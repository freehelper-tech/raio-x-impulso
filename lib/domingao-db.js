/* Conexões da campanha (somente servidor). Um pool PRÓPRIO por usuário:
   sql.connect() é global no mssql e misturaria os acessos entre as rotas. */
import sql from "mssql";

const pools = new Map();

export async function pool(papel) {
  const atual = pools.get(papel);
  if (atual) {
    try { const p = await atual; if (p.connected) return p; } catch {}
    if (pools.get(papel) === atual) pools.delete(papel);
    if (pools.has(papel)) return pools.get(papel);
  }
  const dash = papel === "dash";
  const nova = new sql.ConnectionPool({
    server: process.env.DOMINGAO_DB_SERVER,
    database: process.env.DOMINGAO_DB_DATABASE,
    user: dash ? process.env.DOMINGAO_DB_DASH_USER : process.env.DOMINGAO_DB_USER,
    password: dash ? process.env.DOMINGAO_DB_DASH_PASSWORD : process.env.DOMINGAO_DB_PASSWORD,
    options: { encrypt: true },
    connectionTimeout: 8000,
    requestTimeout: 8000,
    // Poucas conexões por instância: no pico a Vercel abre várias instâncias.
    pool: { max: papel === "eventos" ? 1 : dash ? 2 : 5, min: 0, idleTimeoutMillis: 20000, acquireTimeoutMillis: 8000 },
  }).connect();
  pools.set(papel, nova);
  nova.then((p) => p.on("error", () => pools.delete(papel)), () => pools.delete(papel));
  return nova;
}
export { sql };
