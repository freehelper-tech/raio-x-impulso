/** POST /api/domingao/evento?t=visita|inicio — contagem anônima para o painel.
 *  É dispensável: se a base estiver ocupada, descarta para não atrapalhar cadastros. */
import { pool, sql } from "@/lib/domingao-db";
let emCurso = 0;
export async function POST(req) {
  const tipo = new URL(req.url).searchParams.get("t");
  if (!["visita", "inicio"].includes(tipo) || emCurso > 40) return new Response(null, { status: 204 });
  emCurso++;
  try {
    await (await pool("eventos")).request().input("t", sql.VarChar(12), tipo).query("INSERT INTO dbo.eventos (tipo) VALUES (@t)");
  } catch (e) { console.error("domingao: evento descartado", e?.code); } finally { emCurso--; }
  return new Response(null, { status: 204 });
}
