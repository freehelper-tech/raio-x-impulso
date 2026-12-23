/**
 * GET /api/klubs/sso?path=
 * Gera uma URL de SSO assinada (HMAC-SHA256, validade 5 min) e redireciona (302).
 * A pessoa cai logada direto na comunidade — por padrão em /conteudos, ou no
 * `path` indicado (deep-link em vídeo/trilha), pulando o onboarding.
 *
 * SEGURANÇA: o login automático só vale para quem ACABOU de criar a própria
 * conta neste diagnóstico. A identidade vem do cookie HttpOnly assinado que
 * /api/klubs/criar grava quando a Klubs confirma a criação (ver lib/sessao.js)
 * — NUNCA de parâmetros da URL. Sem cookie válido (já era membro, expirou,
 * acesso direto), a pessoa vai para a tela de login da comunidade e entra com
 * a senha dela.
 *
 * Gerado no momento do clique, então o token nunca expira antes do uso.
 * O secret nunca vai ao navegador.
 */
import crypto from "crypto";
import { sessaoDaRequisicao } from "@/lib/sessao";

const COMMUNITY = "https://comunidade.impulsostone.com.br";
const SSO_URL = process.env.KLUBS_SSO_URL || `${COMMUNITY}/api/sso`;
const SSO_SECRET = process.env.KLUBS_SSO_SECRET;
// Onde a pessoa cai após logar (área de conteúdos, não o onboarding da home).
const RETURN_URL = process.env.KLUBS_SSO_RETURN_URL || `${COMMUNITY}/conteudos`;
const LOGIN_URL = process.env.NEXT_PUBLIC_KLUBS_LOGIN_URL || `${COMMUNITY}/login`;

// path de destino dentro da comunidade (ex.: /p/formacao-empreendedora/14).
// Só aceita caminho absoluto simples — nunca "//host" nem esquema externo.
function destinoSeguro(path) {
  if (!path || typeof path !== "string") return null;
  if (!/^\/[A-Za-z0-9\-_/]*$/.test(path) || path.startsWith("//")) return null;
  return COMMUNITY + path;
}

function redirecionar(url) {
  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const destino = destinoSeguro(searchParams.get("path"));
  const sessao = sessaoDaRequisicao(req);

  // Sem sessão válida: nada de login automático. Tela de login da comunidade.
  if (!SSO_SECRET || !sessao) {
    return redirecionar(LOGIN_URL);
  }

  const data = {
    external_user_id: String(sessao.id || sessao.email),
    email: sessao.email,
    name: sessao.nome,
    timestamp: Math.floor(Date.now() / 1000),
    return_url: destino || RETURN_URL,
  };
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  const signature = crypto.createHmac("sha256", SSO_SECRET).update(payload).digest("hex");
  return redirecionar(`${SSO_URL}?payload=${payload}&signature=${signature}`);
}
