// Cria na Klubs as contas dos cadastros da campanha, no ritmo que a API aceita.
//   node scripts/domingao-fila.mjs              -> só mostra os números, não altera nada
//   node scripts/domingao-fila.mjs --enviar     -> cria as contas (pode parar e rodar de novo)
//   node scripts/domingao-fila.mjs --enviar --limite 3   -> só as 3 primeiras
//   node scripts/domingao-fila.mjs --planilha   -> plano B: CSV com CPF para a Klubs importar
import fs from "node:fs"; import crypto from "node:crypto"; import sql from "mssql";
import { rotularRespostas } from "../lib/diagnostico.js";

const env = {};
for (const l of fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) { const m = l.match(/^([A-Z0-9_]+)=(.*)$/); if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
const args = process.argv.slice(2), tem = (a) => args.includes(a);
const limite = tem("--limite") ? Number(args[args.indexOf("--limite") + 1]) : Infinity;
if (tem("--limite") && !(limite > 0)) { console.error("--limite precisa de um número."); process.exit(1); }
const PASTA = process.env.HOME + "/.config/impulso-domingao";
const API = process.env.KLUBS_API_BASE || env.KLUBS_API_BASE || "https://comunidade.impulsostone.com.br/api/v1";
const PRODUTO = { semnegocio: 1, ate3m: 2, "3m18m": 3, mais18m: 4 };
const POR_MINUTO = 100; // o limite da chave é 120; a folga é da página da raiz
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const db = await new sql.ConnectionPool({ server: env.DOMINGAO_DB_SERVER, database: env.DOMINGAO_DB_DATABASE, user: env.DOMINGAO_DB_FILA_USER, password: env.DOMINGAO_DB_FILA_PASSWORD, options: { encrypt: true } }).connect();
const q = async (s, p = {}) => { const r = db.request(); for (const [k, v] of Object.entries(p)) r.input(k, v); return (await r.query(s)).recordset; };
const resumo = async () => console.table(await q("SELECT klubs_status situacao, COUNT(*) total FROM dbo.cadastros GROUP BY klubs_status"));
const abrir = (c) => { chave ??= crypto.createPrivateKey(fs.readFileSync(PASTA + "/chave-privada.pem")); return crypto.privateDecrypt({ key: chave, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(c, "base64")).toString(); };
let chave;
// Mesma pessoa mais de uma vez (CPF, e-mail ou WhatsApp): vale o primeiro cadastro.
const REPETIDO = "EXISTS (SELECT 1 FROM dbo.cadastros b WHERE b.seq < a.seq AND (b.cpf_hash = a.cpf_hash OR b.email = a.email OR b.whatsapp = a.whatsapp))";

let proxima = 0;
async function klubs(metodo, rota, corpo) {
  for (let t = 0; t < 6; t++) {
    const falta = proxima - Date.now(); proxima = Math.max(Date.now(), proxima) + 60000 / POR_MINUTO; if (falta > 0) await esperar(falta);
    const r = await fetch(API + rota, { method: metodo, signal: AbortSignal.timeout(30000), headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: "Bearer " + env.KLUBS_API_TOKEN }, body: corpo && JSON.stringify(corpo) });
    if (r.status === 429) { const s = Number(r.headers.get("retry-after")) || 30; console.log(`limite da Klubs: esperando ${s}s`); await esperar(s * 1000); continue; }
    return { status: r.status, j: await r.json().catch(() => ({})) };
  }
  throw new Error("limite da Klubs persistente");
}
const marcar = (seq, st, id = null, det = null) => q("UPDATE dbo.cadastros SET klubs_status=@st, klubs_id=COALESCE(@id,klubs_id), klubs_detalhe=@det, klubs_em=SYSUTCDATETIME() WHERE seq=@seq", { seq, st, id, det: det?.slice(0, 300) ?? null });

await resumo();
if (tem("--planilha")) {
  const l = await q(`SELECT a.* FROM dbo.cadastros a WHERE a.klubs_status IN ('pendente','erro') AND a.cpf_cifrado IS NOT NULL AND NOT ${REPETIDO} ORDER BY a.seq`);
  // aspas em tudo; apóstrofo evita que o Excel execute texto começado por = + - @
  const c = (v) => `"${String(v ?? "").replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const linhas = l.map((x) => [x.nome, x.email, x.whatsapp, abrir(x.cpf_cifrado), x.origem, x.faixa_etaria, x.renda, rotularRespostas({ q2: x.q2 }).q2, x.segmento].map(c).join(";"));
  const arq = `${PASTA}/cadastros-domingao-${Date.now()}.csv`;
  fs.writeFileSync(arq, "\ufeff" + ["nome;email;telefone;cpf;comunidade-originadora;faixa-etaria;faixa-de-renda-mensal;tempo-de-negocio;segmento-de-mercado", ...linhas].join("\r\n"), { mode: 0o600 });
  console.log(`${l.length} cadastros em ${arq}\nTem CPF: envie só por canal seguro e apague depois.`);
} else if (tem("--enviar")) {
  await q(`UPDATE a SET klubs_status='repetido' FROM dbo.cadastros a WHERE a.klubs_status='pendente' AND ${REPETIDO}`);
  let feitos = 0, seguidos = 0;
  while (feitos < limite) {
    const [x] = await q("SELECT TOP 1 * FROM dbo.cadastros WHERE klubs_status IN ('enviando','pendente') AND cpf_cifrado IS NOT NULL ORDER BY CASE klubs_status WHEN 'enviando' THEN 0 ELSE 1 END, seq");
    if (!x) break;
    feitos++;
    try {
      let id = x.klubs_id;
      if (x.klubs_status === "enviando" && !id) { // parou no meio: vê se a conta chegou a ser criada
        const b = await klubs("GET", "/users?email=" + encodeURIComponent(x.email));
        if (b.status !== 200) throw new Error("consulta " + b.status);
        id = (b.j.data || []).find((u) => String(u.email).toLowerCase() === x.email)?.id ?? null;
      }
      if (!id) {
        await marcar(x.seq, "enviando");
        const r = await klubs("POST", "/users", {
          name: x.nome, email: x.email, phone: x.whatsapp,
          username: (x.email.split("@")[0].replace(/[^a-z0-9]/g, "").slice(0, 20) || "membro") + "-" + crypto.randomBytes(3).toString("hex"),
          password: crypto.randomBytes(18).toString("base64url") + "aA1!", // aleatória e descartada: a pessoa cria a dela
          custom_fields: { cpf: abrir(x.cpf_cifrado), "comunidade-originadora": x.origem, "faixa-etaria": x.faixa_etaria, "faixa-de-renda-mensal": x.renda, "tempo-de-negocio": rotularRespostas({ q2: x.q2 }).q2, "segmento-de-mercado": x.segmento },
        });
        if (r.status === 409 || r.status === 422) {
          const campos = Object.keys(r.j.errors || {}), unicos = campos.length > 0 && campos.every((c) => /email|phone|cpf/i.test(c)) && /exist|taken|cadastrad|registrad|utilizad|em uso|já/i.test(JSON.stringify(r.j.errors));
          await marcar(x.seq, r.status === 409 || unicos ? "ja_existe" : "erro", null, "campos: " + campos.join(", "));
          seguidos = r.status === 409 || unicos ? 0 : seguidos + 1;
          if (seguidos >= 5) throw new Error("5 recusas seguidas da Klubs");
          continue;
        }
        if (r.status !== 201) throw new Error("Klubs respondeu " + r.status);
        id = (r.j.data || r.j).id;
        await marcar(x.seq, "enviando", id);
      }
      const v = await klubs("POST", `/products/${PRODUTO[x.q2]}/users`, { user_ids: [id], is_active: true, source: "api" });
      await marcar(x.seq, "criado", id, v.status < 300 ? null : "turma não vinculada: " + v.status);
      seguidos = 0;
      if (feitos % 50 === 0) console.log(new Date().toLocaleTimeString("pt-BR"), feitos, "processados");
    } catch (e) { console.error("Parei no cadastro", x.seq + ":", e.message, "\nPode rodar de novo: continua daqui."); process.exitCode = 1; break; }
  }
  await resumo();
} else console.log("Nada foi alterado.");
await db.close();
