/**
 * POST /api/klubs/webhook
 * Recebe eventos da Klubs (ex.: user.created) e marca a conversão na nossa base.
 *
 * Segurança (guia Klubs): a requisição traz o header
 *   X-Klubs-Signature: sha256=<hmac>
 * onde <hmac> é o HMAC-SHA256 do CORPO CRU, com o secret do webhook.
 * Validamos em tempo constante. Cada webhook tem seu próprio secret.
 *
 * Idempotente: a Klubs pode reentregar o mesmo evento; marcar por e-mail é seguro.
 * Responder rápido (timeout deles é 10s).
 */

import crypto from "crypto";
import sql from "mssql";

const WEBHOOK_SECRET = process.env.KLUBS_WEBHOOK_SECRET;

// Usuário de banco separado, com permissão de UPDATE (princípio de menor
// privilégio). Se não configurado, o webhook só valida e loga (não grava).
const DB_CONFIG = {
  server: process.env.RAIOX_DB_SERVER || "dev-free-helper.database.windows.net",
  database: process.env.RAIOX_DB_DATABASE || "impulso-raiox",
  user: process.env.RAIOX_DB_WEBHOOK_USER,
  password: process.env.RAIOX_DB_WEBHOOK_PASSWORD,
  options: { encrypt: true },
  pool: { max: 2, min: 0 },
};

// Pool resiliente a serverless (conexão pode morrer entre invocações):
// reaproveita só se conectado; senão reconecta, com 1 retry em erro de conexão.
let poolPromise = null;
async function getPool() {
  if (poolPromise) {
    try {
      const p = await poolPromise;
      if (p.connected) return p;
      try { await p.close(); } catch {}
    } catch {}
    poolPromise = null;
  }
  // Pool PRÓPRIO desta rota. sql.connect() usa o pool GLOBAL do mssql: se outra
  // rota (com outro usuário de banco) conectar antes na mesma função, esta
  // herdaria a conexão dela e o comando seria negado por permissão.
  poolPromise = new sql.ConnectionPool(DB_CONFIG).connect().catch((err) => {
    poolPromise = null;
    throw err;
  });
  return poolPromise;
}

async function marcarMembro(email) {
  if (!DB_CONFIG.user || !DB_CONFIG.password || !email) return;
  const run = async () => {
    const pool = await getPool();
    await pool
      .request()
      .input("email", sql.NVarChar(180), email.toLowerCase())
      .query(`
        UPDATE dbo.diagnosticos
           SET virou_membro = 1, virou_membro_em = SYSUTCDATETIME()
         WHERE email = @email AND virou_membro = 0;
      `);
  };
  try {
    await run();
  } catch (err) {
    if (["ECONNCLOSED", "ESOCKET", "ETIMEOUT", "ECONNRESET", "ENOTOPEN"].includes(err?.code)) {
      poolPromise = null;
      try { await run(); return; } catch (e2) { console.error("Webhook: retry falhou:", e2); return; }
    }
    console.error("Webhook: falha ao marcar membro:", err);
  }
}

export async function POST(req) {
  const raw = await req.text(); // CORPO CRU — não pode reserializar antes de validar

  // Sem secret configurado ainda (pré-setup): não processa, mas não gera retry.
  if (!WEBHOOK_SECRET) {
    console.warn("Webhook recebido sem KLUBS_WEBHOOK_SECRET configurado — ignorando.");
    return new Response("ok", { status: 200 });
  }

  const expected =
    "sha256=" + crypto.createHmac("sha256", WEBHOOK_SECRET).update(raw).digest("hex");
  const received = req.headers.get("x-klubs-signature") || "";
  const valid =
    expected.length === received.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(received));
  if (!valid) {
    return new Response("assinatura inválida", { status: 401 });
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("json inválido", { status: 400 });
  }

  const evento = payload?.event;
  const data = payload?.data || {};
  // Ignora payloads de teste do painel (data.test === true) sem gravar.
  const ehTeste = data?.test === true;

  if (evento === "user.created" && !ehTeste) {
    await marcarMembro(data.email);
  }

  return new Response("ok", { status: 200 });
}
