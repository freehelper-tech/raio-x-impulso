/**
 * POST /api/diagnostico
 * Grava um diagnóstico na BASE DEDICADA do Raio-X (Azure SQL).
 *
 * Isolamento:
 *  - Conecta somente no banco definido em RAIOX_DB_* (base exclusiva do projeto).
 *  - Não conhece nem toca em nenhuma outra base.
 *
 * Segurança:
 *  - Senha vem de RAIOX_DB_PASSWORD (variável de ambiente).
 *  - Usuário do banco (raiox_api) só tem permissão de INSERT.
 *  - Campos validados e parametrizados (sem SQL injection).
 *
 * Privacidade: a chave da pessoa aqui é SÓ o e-mail. Nome, WhatsApp, CPF, senha
 * e os dados de perfil (idade, renda, segmento, origem) vão apenas para a Klubs
 * e não são gravados nesta base — só as respostas do diagnóstico.
 *
 * Retorno: { ok: true, id } — o id serve para a etapa da comunidade (Klubs).
 */

import crypto from "crypto";
import sql from "mssql";
import { calcular } from "@/lib/diagnostico";

const DB_CONFIG = {
  server: process.env.RAIOX_DB_SERVER || "dev-free-helper.database.windows.net",
  database: process.env.RAIOX_DB_DATABASE || "impulso-raiox",
  user: process.env.RAIOX_DB_USER || "raiox_api",
  password: process.env.RAIOX_DB_PASSWORD,
  options: { encrypt: true },
  pool: { max: 3, min: 0 },
};

// Pool resiliente a serverless: entre invocações a função congela e a conexão
// TCP pode morrer; um pool cacheado "morto" derruba todas as chamadas seguintes.
// Aqui: reaproveita só se ainda conectado; senão descarta e reconecta.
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

// Executa a operação; se falhar por conexão morta, reconecta e tenta 1x de novo.
async function comPool(fn) {
  try {
    return await fn(await getPool());
  } catch (err) {
    const eCon = ["ECONNCLOSED", "ESOCKET", "ETIMEOUT", "ECONNRESET", "ENOTOPEN"].includes(err?.code);
    if (!eCon) throw err;
    poolPromise = null;
    return await fn(await getPool());
  }
}

const clean = (v, max) => String(v ?? "").trim().slice(0, max);
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

const OPT = {
  q1: ["vender", "precificar", "organizar", "divulgar", "credito", "tempo"],
  q2: ["semnegocio", "ate3m", "3m18m", "mais18m"],
  q3: ["ate2k", "2a5k", "5a10k", "mais10k", "naorespondo"],
  q4: ["loja", "instagram", "indicacao", "delivery", "feira", "outro"],
  q5: ["exato", "ideia", "nao", "naosobra"],
  q6: ["sempre", "asvez", "misturo", "nemsabe"],
  q7: ["sim", "maisoumenos", "nao", "nunca"],
  q8: ["planilha", "algumas", "nao", "saldo"],
};

const pick = (v, allowed) => (allowed.includes(v) ? v : null);

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, erro: "JSON inválido" }, { status: 400 });
  }

  const email = clean(body.email, 180).toLowerCase();
  const respostas = body.respostas || {};

  // Validações
  if (!emailOk(email)) {
    return Response.json({ ok: false, erro: "E-mail inválido" }, { status: 400 });
  }
  if (body.lgpd !== true) {
    return Response.json(
      { ok: false, erro: "Consentimento LGPD obrigatório" },
      { status: 400 }
    );
  }

  // Normaliza respostas contra a lista de opções válidas
  const r = {};
  for (const q of Object.keys(OPT)) r[q] = pick(respostas[q], OPT[q]);

  // Recalcula o resultado no servidor (fonte da verdade)
  const resultado = calcular(r);
  const top3 = resultado.top3.map((t) => t.tema).join(",");

  // Modo demo: sem banco configurado, não grava (retorna id fake) — permite
  // rodar em localhost/Vercel só pra demonstração, sem provisionar Azure.
  if (!DB_CONFIG.password) {
    console.warn("Diagnóstico em modo demo (sem RAIOX_DB_PASSWORD): não gravando.");
    return Response.json({ ok: true, id: null, demo: true });
  }

  try {
    // id gerado no app: dispensa OUTPUT/SELECT, mantendo o usuário com só INSERT.
    const id = crypto.randomUUID();

    await comPool((pool) => {
      const request = pool.request();
      request
      // nome é NOT NULL na tabela: gravamos vazio (não guardamos o nome aqui).
      .input("nome", sql.NVarChar(120), "")
      .input("email", sql.NVarChar(180), email)
      .input("whatsapp", sql.NVarChar(20), null)
      .input("tema_principal", sql.NVarChar(20), resultado.principal)
      .input("top3", sql.NVarChar(200), top3)
      .input("q1", sql.NVarChar(30), r.q1)
      .input("q2", sql.NVarChar(30), r.q2)
      .input("q3", sql.NVarChar(30), r.q3)
      .input("q4", sql.NVarChar(30), r.q4)
      .input("q5", sql.NVarChar(30), r.q5)
      .input("q6", sql.NVarChar(30), r.q6)
      .input("q7", sql.NVarChar(30), r.q7)
      .input("q8", sql.NVarChar(30), r.q8)
      .input("sc", sql.Int, resultado.scores.caixa)
      .input("sp", sql.Int, resultado.scores.preco)
      .input("sv", sql.Int, resultado.scores.vendas)
      .input("sd", sql.Int, resultado.scores.digital)
      .input("scr", sql.Int, resultado.scores.credito)
      .input("lgpd", sql.Bit, 1)
      .input("origem", sql.NVarChar(60), "raio-x-impulso")
      .input("id", sql.UniqueIdentifier, id);

      return request.query(`
        INSERT INTO dbo.diagnosticos
          (id, nome, email, whatsapp, tema_principal, top3,
           q1_dificuldade, q2_tempo, q3_faturamento, q4_canal,
           q5_lucro, q6_dinheiro, q7_produto, q8_controle,
           score_caixa, score_preco, score_vendas, score_digital, score_credito,
           lgpd_consentimento, origem)
        VALUES
          (@id, @nome, @email, @whatsapp, @tema_principal, @top3,
           @q1, @q2, @q3, @q4, @q5, @q6, @q7, @q8,
           @sc, @sp, @sv, @sd, @scr,
           @lgpd, @origem);
      `);
    });

    return Response.json({ ok: true, id });
  } catch (err) {
    console.error("Erro ao gravar diagnóstico:", err);
    return Response.json({ ok: false, erro: "Erro interno" }, { status: 500 });
  }
}
