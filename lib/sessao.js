/* =========================================================================
   Sessão curta do Raio-X (somente servidor).

   Problema que resolve: o login automático (SSO) na comunidade só pode valer
   para quem ACABOU de criar a própria conta neste diagnóstico. Antes, a rota
   de SSO aceitava qualquer e-mail vindo na URL — quem digitasse o e-mail de
   outro membro entrava na conta dele.

   Como funciona: quando a Klubs confirma a criação da conta (201), gravamos um
   cookie HttpOnly assinado (HMAC) com e-mail, nome e validade curta. A rota de
   SSO só gera o link de entrada se esse cookie for válido. Nenhum dado pessoal
   trafega na URL e o navegador (JS) não consegue ler nem forjar o cookie.
========================================================================= */
import crypto from "crypto";

export const COOKIE_SESSAO = "raiox_sessao";
const VALIDADE_S = 2 * 60 * 60; // 2 horas: tempo de ler o laudo e clicar nos vídeos

// Chave derivada do secret do SSO com um contexto próprio, para que uma
// assinatura daqui nunca sirva como assinatura de SSO (e vice-versa).
function chave() {
  const base = process.env.KLUBS_SSO_SECRET;
  if (!base) return null;
  return crypto.createHmac("sha256", base).update("raiox-sessao-v1").digest();
}

function assinar(payload, k) {
  return crypto.createHmac("sha256", k).update(payload).digest("base64url");
}

/** Gera o valor do cookie. Retorna null se não houver secret configurado. */
export function criarSessao({ email, nome, id }) {
  const k = chave();
  if (!k || !email) return null;
  const dados = {
    e: String(email).toLowerCase(),
    n: String(nome || "").slice(0, 120),
    i: id ? String(id) : "",
    x: Math.floor(Date.now() / 1000) + VALIDADE_S,
  };
  const payload = Buffer.from(JSON.stringify(dados)).toString("base64url");
  return `${payload}.${assinar(payload, k)}`;
}

/** Valida o cookie. Retorna { email, nome, id } ou null. */
export function lerSessao(valor) {
  const k = chave();
  if (!k || !valor || typeof valor !== "string") return null;
  const [payload, sig, ...resto] = valor.split(".");
  if (!payload || !sig || resto.length) return null;
  const esperado = assinar(payload, k);
  const a = Buffer.from(sig);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!d?.e || typeof d.x !== "number" || d.x < Math.floor(Date.now() / 1000)) return null;
    return { email: d.e, nome: d.n || "", id: d.i || "" };
  } catch {
    return null;
  }
}

/** Cabeçalho Set-Cookie para gravar a sessão. */
export function cookieSessao(valor) {
  return `${COOKIE_SESSAO}=${valor}; Path=/api/klubs; Max-Age=${VALIDADE_S}; HttpOnly; Secure; SameSite=Lax`;
}

/** Cabeçalho Set-Cookie para apagar a sessão. */
export function cookieLimpar() {
  return `${COOKIE_SESSAO}=; Path=/api/klubs; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

/** Extrai o valor do cookie de sessão do cabeçalho Cookie da requisição. */
export function sessaoDaRequisicao(req) {
  const bruto = req.headers.get("cookie") || "";
  for (const parte of bruto.split(";")) {
    const i = parte.indexOf("=");
    if (i > 0 && parte.slice(0, i).trim() === COOKIE_SESSAO) {
      return lerSessao(parte.slice(i + 1).trim());
    }
  }
  return null;
}
