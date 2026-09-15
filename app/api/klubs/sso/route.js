/**
 * GET /api/klubs/sso?email=&nome=&id=&path=
 * Gera uma URL de SSO assinada (HMAC-SHA256, validade 5 min) e redireciona (302).
 * A pessoa cai logada direto na comunidade — por padrão em /conteudos, ou no
 * `path` indicado (deep-link em vídeo/trilha), pulando o onboarding.
 * A conta já foi criada antes (no fim do diagnóstico).
 *
 * Gerado no momento do clique, então o token nunca expira antes do uso.
 * O secret nunca vai ao navegador.
 */
import crypto from "crypto";

const COMMUNITY = "https://comunidade.impulsostone.com.br";
const SSO_URL = process.env.KLUBS_SSO_URL || `${COMMUNITY}/api/sso`;
const SSO_SECRET = process.env.KLUBS_SSO_SECRET;
// Onde a pessoa cai após logar (área de conteúdos, não o onboarding da home).
const RETURN_URL = process.env.KLUBS_SSO_RETURN_URL || `${COMMUNITY}/conteudos`;

// path de destino dentro da comunidade (ex.: /p/formacao-empreendedora/14).
// Só aceita caminho absoluto simples — nunca "//host" nem esquema externo.
function destinoSeguro(path) {
  if (!path || typeof path !== "string") return null;
  if (!/^\/[A-Za-z0-9\-_/]*$/.test(path)) return null;
  return COMMUNITY + path;
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const email = (searchParams.get("email") || "").trim().toLowerCase();
  const nome = (searchParams.get("nome") || "").trim();
  const externalId = searchParams.get("id") || email;
  const destino = destinoSeguro(searchParams.get("path"));

  // Sem secret ou sem email: manda pro destino/padrão sem SSO como fallback.
  if (!SSO_SECRET || !email) {
    return Response.redirect(destino || RETURN_URL, 302);
  }

  const data = {
    external_user_id: String(externalId),
    email,
    name: nome,
    timestamp: Math.floor(Date.now() / 1000),
    return_url: destino || RETURN_URL,
  };
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  const signature = crypto.createHmac("sha256", SSO_SECRET).update(payload).digest("hex");
  const url = `${SSO_URL}?payload=${payload}&signature=${signature}`;

  return Response.redirect(url, 302);
}
