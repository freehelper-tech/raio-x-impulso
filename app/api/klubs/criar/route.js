/**
 * POST /api/klubs/criar
 * Cria o membro na Comunidade Impulso (Klubs) via POST /users.
 *
 * Body: { nome, email, whatsapp?, senha, cpf, faixaEtaria, renda, segmento, diagId?, respostas }
 *
 * A senha e o CPF são escolhidos/informados pela pessoa, trafegam por HTTPS até
 * aqui, são repassados à Klubs e NUNCA são gravados na nossa base nem logados.
 *
 * A Klubs exige 6 custom_fields obrigatórios (confirmado via API):
 *   cpf, comunidade-originadora, faixa-etaria, faixa-de-renda-mensal,
 *   tempo-de-negocio, segmento-de-mercado
 *
 * Autenticação: token Bearer (KLUBS_API_TOKEN).
 */

import crypto from "crypto";
import { rotularRespostas, cpfValido } from "@/lib/diagnostico";

const API_BASE = process.env.KLUBS_API_BASE || "https://comunidade.impulsostone.com.br/api/v1";
const API_TOKEN = process.env.KLUBS_API_TOKEN;
const SSO_URL = process.env.KLUBS_SSO_URL || "https://comunidade.impulsostone.com.br/api/sso";
const SSO_SECRET = process.env.KLUBS_SSO_SECRET;
const SSO_RETURN_URL = process.env.KLUBS_SSO_RETURN_URL || null; // opcional: onde cair após login

// Gera a URL de SSO assinada (cai logado direto). Secret nunca vai ao navegador.
// Formato Klubs: payload = base64url(JSON), signature = HMAC-SHA256(payload) hex.
function gerarSsoUrl({ externalId, email, name }) {
  if (!SSO_SECRET) return null;
  const data = {
    external_user_id: String(externalId || email),
    email,
    name,
    timestamp: Math.floor(Date.now() / 1000), // validade de 5 min (gerado no clique)
  };
  if (SSO_RETURN_URL) data.return_url = SSO_RETURN_URL;
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  const signature = crypto.createHmac("sha256", SSO_SECRET).update(payload).digest("hex");
  return `${SSO_URL}?payload=${payload}&signature=${signature}`;
}
// Valor fixo da "Comunidade Originadora". Trocar para "Raio-X Diagnóstico"
// quando a Klubs criar essa opção no painel.
const ORIGINADORA = process.env.KLUBS_COMUNIDADE_ORIGINADORA || "Freehelper";

// Campos EXTRA opcionais: { "<chaveNaKlubs>": "<nossoCampo>" } — usar só para
// campos que existam de fato no painel da Klubs (ex.: um "id_diagnostico" futuro).
// nossoCampo pode ser: origem, diagId, q1..q8 (rótulos legíveis).
function customFieldsExtra() {
  try {
    return JSON.parse(process.env.KLUBS_CUSTOM_FIELDS || "{}");
  } catch {
    return {};
  }
}

// Mapa estágio (tempo de negócio, valor do q2) -> produto/turma da Klubs.
// Confirmado via GET /products/{id}: 1..4 são os estágios do programa.
// Trocar via env KLUBS_PRODUTO_POR_ESTAGIO quando a Klubs criar a lógica nova.
const PRODUTO_POR_ESTAGIO_PADRAO = {
  semnegocio: 1, // "Ainda não tenho um negócio"
  ate3m: 2, // "Até 3 meses de negócio"
  "3m18m": 3, // "De 3 meses a 1 ano e meio de negócio"
  mais18m: 4, // "Mais de 1 ano e meio de negócio"
};
function produtoDoEstagio(q2) {
  let mapa = PRODUTO_POR_ESTAGIO_PADRAO;
  try {
    if (process.env.KLUBS_PRODUTO_POR_ESTAGIO) mapa = JSON.parse(process.env.KLUBS_PRODUTO_POR_ESTAGIO);
  } catch {
    /* usa o padrão */
  }
  return mapa[q2] || null;
}

// Vincula o membro à turma/produto (não bloqueia: se falhar, o membro já existe).
async function vincularProduto(memberId, produtoId) {
  if (!memberId || !produtoId) return;
  try {
    const r = await fetch(`${API_BASE}/products/${produtoId}/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${API_TOKEN}`,
      },
      // "source" só aceita valores da lista da Klubs (manual, api, stripe...).
      // A origem "Raio-X" fica registrada no custom field comunidade-originadora.
      body: JSON.stringify({
        user_ids: [memberId],
        is_active: true,
        source: "api",
      }),
    });
    if (!r.ok) console.error("Vínculo ao produto falhou:", produtoId, r.status);
  } catch (err) {
    console.error("Erro ao vincular produto:", err);
  }
}

function gerarUsername(email) {
  const base =
    String(email).split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20) || "membro";
  const suf = Math.random().toString(36).slice(2, 6);
  return `${base}-${suf}`;
}

const digits = (v) => String(v ?? "").replace(/\D/g, "");

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, erro: "JSON inválido" }, { status: 400 });
  }

  const nome = String(body.nome || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const senha = String(body.senha || "");
  const whatsapp = digits(body.whatsapp);
  const cpf = String(body.cpf || "").trim();
  const origem = String(body.origem || "").trim(); // "Comunidade Originadora" (a pessoa escolhe)
  const faixaEtaria = String(body.faixaEtaria || "").trim();
  const renda = String(body.renda || "").trim();
  const segmento = String(body.segmento || "").trim();
  const diagId = body.diagId || null;
  const respostas = body.respostas || {};

  // Validações (espelham as do cliente; nunca confiar só no front)
  const erros = {};
  if (nome.length < 2) erros.nome = "Nome inválido.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.email = "E-mail inválido.";
  if (senha.length < 8) erros.senha = "Senha muito curta.";
  if (!cpfValido(cpf)) erros.cpf = "CPF inválido.";
  if (!origem) erros.origem = "Origem obrigatória.";
  if (!faixaEtaria) erros.faixaEtaria = "Faixa etária obrigatória.";
  if (!renda) erros.renda = "Faixa de renda obrigatória.";
  if (!segmento) erros.segmento = "Segmento obrigatório.";
  if (Object.keys(erros).length) {
    return Response.json({ ok: false, erros }, { status: 400 });
  }

  if (!API_TOKEN) {
    return Response.json({ ok: false, pendente: "token" }, { status: 200 });
  }

  const tempoNegocio = rotularRespostas(respostas).q2 || null; // q2 alinhado à Klubs

  // 6 campos obrigatórios da Klubs
  const custom_fields = {
    cpf,
    "comunidade-originadora": origem || ORIGINADORA,
    "faixa-etaria": faixaEtaria,
    "faixa-de-renda-mensal": renda,
    "segmento-de-mercado": segmento,
  };
  if (tempoNegocio) custom_fields["tempo-de-negocio"] = tempoNegocio;

  // Campos extra opcionais (só se configurados e existentes no painel da Klubs)
  const valores = { origem: "raio-x-impulso", diagId: diagId || "", ...rotularRespostas(respostas) };
  for (const [chaveKlubs, nossoCampo] of Object.entries(customFieldsExtra())) {
    if (valores[nossoCampo] != null && valores[nossoCampo] !== "") {
      custom_fields[chaveKlubs] = valores[nossoCampo];
    }
  }

  const payload = {
    name: nome,
    email,
    username: gerarUsername(email),
    password: senha,
    ...(whatsapp ? { phone: whatsapp } : {}),
    custom_fields,
  };

  try {
    const resp = await fetch(`${API_BASE}/users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${API_TOKEN}`,
      },
      body: JSON.stringify(payload),
    });

    if (resp.status === 201) {
      // Pega o id do membro recém-criado e vincula à turma do seu estágio (q2).
      const criado = await resp.json().catch(() => ({}));
      const memberId = (criado?.data || criado)?.id;
      const produtoId = produtoDoEstagio(respostas.q2);
      await vincularProduto(memberId, produtoId);

      // SSO: cai logado direto (sem tela de login).
      const redirect = gerarSsoUrl({ externalId: diagId || memberId, email, name: nome });
      return Response.json({ ok: true, criado: true, memberId, produtoId, redirect });
    }

    // 422/409: pode ser "e-mail já existe" (tratar como já-membro) ou validação.
    if (resp.status === 422 || resp.status === 409) {
      const data = await resp.json().catch(() => ({}));
      const errs = data?.errors || {};
      const emailJaExiste = JSON.stringify(errs.email || "")
        .toLowerCase()
        .match(/exist|taken|cadastrad|registrad/);
      if (emailJaExiste || resp.status === 409) {
        // Já é membro: manda logar via SSO mesmo assim.
        const redirect = gerarSsoUrl({ externalId: diagId || email, email, name: nome });
        return Response.json({ ok: true, jaExiste: true, redirect });
      }
      // Outra validação (ex.: opção fora da lista) — devolve pro cliente.
      const erros = {};
      for (const [k, v] of Object.entries(errs)) erros[k] = Array.isArray(v) ? v[0] : String(v);
      return Response.json({ ok: false, erros }, { status: 200 });
    }

    console.error("Klubs POST /users falhou:", resp.status);
    return Response.json({ ok: false, erro: "Falha na Klubs", status: resp.status }, { status: 200 });
  } catch (err) {
    console.error("Erro ao chamar Klubs:", err);
    return Response.json({ ok: false, erro: "Erro de rede" }, { status: 200 });
  }
}
