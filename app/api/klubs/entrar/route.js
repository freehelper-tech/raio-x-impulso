/**
 * GET /api/klubs/entrar?id=<diagnostico_id>&email=&nome=
 * Ponte para a comunidade Impulso Stone (Klubs). Pluggável por env KLUBS_MODE.
 *
 *  KLUBS_MODE=register  (padrão, funciona HOJE)
 *      Redireciona para o cadastro próprio da comunidade. Não depende da Klubs.
 *      A pessoa cria conta lá; o lead já ficou salvo na nossa base antes.
 *
 *  KLUBS_MODE=api       (ligar quando a Klubs confirmar token/endpoint)
 *      Cria/convida o membro via API da Klubs e redireciona para a comunidade.
 *      -> Só entrega o "sem novo cadastro". Se a Klubs oferecer magic link/SSO,
 *         é aqui que ele entra (redirect já autenticado).
 *
 * Nota: até a Klubs confirmar auto-login/SSO, não há como logar a pessoa
 * automaticamente. Mantemos o fallback 'register' para nunca travar o fluxo.
 */

const MODE = process.env.KLUBS_MODE || "register";
const REGISTER_URL =
  process.env.KLUBS_REGISTER_URL ||
  "https://comunidade.impulsostone.com.br/stone/register";
const API_BASE = process.env.KLUBS_API_BASE;
const API_TOKEN = process.env.KLUBS_API_TOKEN;
const COMMUNITY_URL =
  process.env.KLUBS_COMMUNITY_URL || "https://comunidade.impulsostone.com.br";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const email = (searchParams.get("email") || "").trim();
  const nome = (searchParams.get("nome") || "").trim();

  // Modo API: cria o membro por trás e manda para a comunidade.
  if (MODE === "api" && API_BASE && API_TOKEN) {
    try {
      const resp = await fetch(`${API_BASE}/members`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${API_TOKEN}`,
        },
        body: JSON.stringify({
          name: nome,
          email,
          tags: ["raio-x-diagnostico"],
        }),
      });

      // Se a Klubs devolver uma URL de acesso/magic link, usamos.
      // (Formato exato depende da doc que a Klubs enviar — ajustar aqui.)
      let destino = COMMUNITY_URL;
      if (resp.ok) {
        const data = await resp.json().catch(() => ({}));
        if (data?.login_url) destino = data.login_url;
      }
      return Response.redirect(destino, 302);
    } catch (err) {
      console.error("Falha ao criar membro na Klubs, caindo no cadastro:", err);
      // Fallback seguro: manda para o cadastro próprio.
      return Response.redirect(REGISTER_URL, 302);
    }
  }

  // Modo padrão (register): cadastro próprio da comunidade.
  return Response.redirect(REGISTER_URL, 302);
}
