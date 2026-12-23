// Apaga os CPFs guardados da campanha depois da importação na Klubs. NÃO TEM VOLTA.
//   node scripts/domingao-limpar-cpf.mjs                    -> só mostra quantos seriam apagados
//   node scripts/domingao-limpar-cpf.mjs --aplicar          -> apaga dos cadastros já resolvidos
//   node scripts/domingao-limpar-cpf.mjs --aplicar --todos  -> apaga de todos, inclusive pendentes
import fs from "node:fs"; import sql from "mssql";
const env = {};
for (const l of fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) { const m = l.match(/^([A-Z0-9_]+)=(.*)$/); if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
const db = await new sql.ConnectionPool({ server: env.DOMINGAO_DB_SERVER, database: env.DOMINGAO_DB_DATABASE, user: env.DOMINGAO_DB_FILA_USER, password: env.DOMINGAO_DB_FILA_PASSWORD, options: { encrypt: true } }).connect();
const onde = "cpf_cifrado IS NOT NULL" + (process.argv.includes("--todos") ? "" : " AND klubs_status IN ('criado','ja_existe','repetido')");
if (process.argv.includes("--aplicar")) {
  // o hash também sai: quem tem a chave conseguiria descobrir o CPF por tentativa
  const r = await db.request().query(`UPDATE dbo.cadastros SET cpf_cifrado = NULL, cpf_hash = CONCAT('apagado-', seq) WHERE ${onde}`);
  console.log("CPFs apagados:", r.rowsAffected[0]);
} else console.log("Seriam apagados:", (await db.request().query(`SELECT COUNT(*) n FROM dbo.cadastros WHERE ${onde}`)).recordset[0].n, "(nada foi alterado)");
console.log("Ainda com CPF:", (await db.request().query("SELECT COUNT(*) n FROM dbo.cadastros WHERE cpf_cifrado IS NOT NULL")).recordset[0].n);
await db.close();
