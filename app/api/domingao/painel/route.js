/** POST /api/domingao/painel { senha } — números e últimos cadastros. Nunca devolve CPF
 *  (o usuário do banco nem tem acesso a essa coluna). */
import crypto from "node:crypto";
import { pool } from "@/lib/domingao-db";

const TZ = "E. South America Standard Time";
const local = (c) => `(${c} AT TIME ZONE 'UTC' AT TIME ZONE '${TZ}')`;
const CONSULTA = `
SELECT COUNT(*) total, SUM(CASE WHEN criado_em>=DATEADD(minute,-5,SYSUTCDATETIME()) THEN 1 ELSE 0 END) ult5 FROM dbo.vw_painel;
SELECT tipo, COUNT(*) n FROM dbo.eventos GROUP BY tipo;
SELECT TOP 60 CONVERT(varchar(16),${local("criado_em")},120) minuto, COUNT(*) n FROM dbo.vw_painel WHERE criado_em>=DATEADD(minute,-60,SYSUTCDATETIME()) GROUP BY CONVERT(varchar(16),${local("criado_em")},120) ORDER BY minuto;
SELECT segmento k, COUNT(*) n FROM dbo.vw_painel GROUP BY segmento ORDER BY n DESC;
SELECT q2 k, COUNT(*) n FROM dbo.vw_painel GROUP BY q2 ORDER BY n DESC;
SELECT tema_principal k, COUNT(*) n FROM dbo.vw_painel GROUP BY tema_principal ORDER BY n DESC;
SELECT TOP 200 CONVERT(varchar(16),${local("criado_em")},120) quando, nome, email, whatsapp, segmento, q2, tema_principal tema FROM dbo.vw_painel ORDER BY seq DESC;`;

let cache = null; // 10s: várias pessoas olhando não pesam na base
const falhas = new Map();
const h = (v) => crypto.createHash("sha256").update(String(v)).digest();

export async function POST(req) {
  const semCache = { "Cache-Control": "no-store" };
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0];
  const f = falhas.get(ip);
  if (f && f.n >= 10 && Date.now() - f.t < 900000) return Response.json({ ok: false, erro: "Muitas tentativas. Espere 15 minutos." }, { status: 429, headers: semCache });
  const { senha } = await req.json().catch(() => ({}));
  const certa = process.env.DOMINGAO_PAINEL_SENHA;
  if (!certa || !crypto.timingSafeEqual(h(senha ?? ""), h(certa))) {
    falhas.set(ip, { n: f && Date.now() - f.t < 900000 ? f.n + 1 : 1, t: Date.now() });
    return Response.json({ ok: false, erro: "Senha incorreta." }, { status: 401, headers: semCache });
  }
  falhas.delete(ip);
  try {
    if (!cache || Date.now() - cache.t > 10000) {
      const [t, ev, min, seg, est, tema, ult] = (await (await pool("dash")).request().query(CONSULTA)).recordsets;
      const e = Object.fromEntries(ev.map((x) => [x.tipo, x.n]));
      cache = { t: Date.now(), d: { total: t[0].total, ult5: t[0].ult5 || 0, visitas: e.visita || 0, inicios: e.inicio || 0, minutos: min, segmentos: seg, estagios: est, temas: tema, ultimos: ult } };
    }
    return Response.json({ ok: true, em: cache.t, ...cache.d }, { headers: semCache });
  } catch (e) {
    console.error("domingao: painel", e?.code, e?.number);
    return Response.json({ ok: false, erro: "Painel indisponível agora. Os cadastros não dependem dele." }, { status: 503, headers: semCache });
  }
}
