// Coloca na base os cadastros que ficaram na reserva. Pode rodar quantas vezes quiser: não duplica.
//   node scripts/domingao-reserva.mjs            -> só mostra quantos há
//   node scripts/domingao-reserva.mjs --aplicar  -> grava na base (não apaga a reserva)
import fs from "node:fs"; import crypto from "node:crypto"; import sql from "mssql";
const env = {};
for (const l of fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) { const m = l.match(/^([A-Z0-9_]+)=(.*)$/); if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
const base = process.env.DOMINGAO_RESERVA_LEITURA_URL || env.DOMINGAO_RESERVA_LEITURA_URL;
if (!base) { console.error("Falta DOMINGAO_RESERVA_LEITURA_URL no .env.local."); process.exit(1); }
const nomes = []; let marca = "";
do {
  const u = new URL(base); u.searchParams.set("restype", "container"); u.searchParams.set("comp", "list"); if (marca) u.searchParams.set("marker", marca);
  const r = await fetch(u); if (!r.ok) { console.error("Reserva respondeu", r.status); process.exit(1); }
  const x = await r.text(); nomes.push(...[...x.matchAll(/<Name>([^<]+)<\/Name>/g)].map((m) => m[1])); marca = x.match(/<NextMarker>([^<]+)<\/NextMarker>/)?.[1] || "";
} while (marca);
console.log("Na reserva:", nomes.length);
if (process.argv.includes("--aplicar") && nomes.length) {
  const chave = crypto.createPrivateKey(fs.readFileSync(process.env.HOME + "/.config/impulso-domingao/chave-privada.pem"));
  const db = await new sql.ConnectionPool({ server: env.DOMINGAO_DB_SERVER, database: env.DOMINGAO_DB_DATABASE, user: env.DOMINGAO_DB_USER, password: env.DOMINGAO_DB_PASSWORD, options: { encrypt: true } }).connect();
  let novos = 0, tinha = 0, falhas = 0;
  for (const n of nomes) {
    try {
      const u = new URL(base); u.pathname = u.pathname.replace(/\/$/, "") + "/" + n;
      const r = await fetch(u); if (!r.ok) throw new Error("leitura " + r.status);
      const p = await r.json(), b = (v) => Buffer.from(v, "base64");
      const k = crypto.privateDecrypt({ key: chave, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, b(p.k));
      const c = crypto.createDecipheriv("aes-256-gcm", k, b(p.iv)); c.setAuthTag(b(p.t));
      const d = JSON.parse(Buffer.concat([c.update(b(p.d)), c.final()]).toString("utf8")); d.criado_em = new Date(d.criado_em);
      const cols = Object.keys(d); if (cols.some((x) => !/^[a-z0-9_]+$/.test(x))) throw new Error("formato inesperado");
      const rq = db.request(); for (const x of cols) rq.input(x, d[x]);
      await rq.query(`INSERT INTO dbo.cadastros (${cols.join(",")}) VALUES (${cols.map((x) => "@" + x).join(",")})`); novos++;
    } catch (e) { if (e.number === 2601 || e.number === 2627) tinha++; else { falhas++; console.error(n, e.message); } }
  }
  console.log({ novos, "já estavam na base": tinha, falhas }); if (falhas) process.exitCode = 1;
  await db.close();
}
