// Limpa nome e WhatsApp das linhas antigas de dbo.diagnosticos (decisão de 23/12/2026:
// a base guarda só o e-mail como chave + as respostas do diagnóstico).
// Uso:  node scripts/limpar-nome-whatsapp.mjs          -> só mostra o que faria
//       node scripts/limpar-nome-whatsapp.mjs --aplicar -> aplica
import fs from "node:fs";
import sql from "mssql";

const env = {};
for (const l of fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const pool = await new sql.ConnectionPool({
  server: env.RAIOX_DB_SERVER, database: env.RAIOX_DB_DATABASE,
  user: env.RAIOX_DB_WEBHOOK_USER, password: env.RAIOX_DB_WEBHOOK_PASSWORD,
  options: { encrypt: true },
}).connect();
const contar = async () => (await pool.request().query(
  "SELECT COUNT(*) total, SUM(CASE WHEN nome <> '' THEN 1 ELSE 0 END) com_nome, COUNT(whatsapp) com_whatsapp FROM dbo.diagnosticos"
)).recordset[0];

console.log("Antes: ", await contar());
if (process.argv.includes("--aplicar")) {
  const r = await pool.request().query("UPDATE dbo.diagnosticos SET nome = '', whatsapp = NULL WHERE nome <> '' OR whatsapp IS NOT NULL");
  console.log("Linhas limpas:", r.rowsAffected[0]);
  console.log("Depois:", await contar());
} else {
  console.log("Nada foi alterado. Rode de novo com --aplicar para limpar.");
}
await pool.close();
