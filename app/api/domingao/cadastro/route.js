/**
 * POST /api/domingao/cadastro — grava o cadastro da campanha na base exclusiva.
 * NÃO fala com a Klubs: as contas são criadas depois, em fila (scripts/domingao-fila.mjs).
 *  - CPF criptografado com chave pública; o site não consegue abrir o que gravou.
 *  - `id` vem do navegador: reenviar o mesmo cadastro não duplica.
 *  - Se a base não responder, guarda na reserva criptografada.
 *  - Só responde ok quando gravou de verdade (na base ou na reserva).
 */
import crypto from "node:crypto";
import { pool, sql } from "@/lib/domingao-db";
import { calcular, cpfValido, KLUBS_OPCOES, QUESTIONS } from "@/lib/diagnostico";
import { guardarReserva } from "@/lib/domingao-reserva";
import { ORIGEM, LGPD_VERSAO, celular, emailOk } from "@/lib/domingao";

export const maxDuration = 30;

let chave;
function cifrarCpf(cpf) {
  chave ??= crypto.createPublicKey({ key: Buffer.from(process.env.DOMINGAO_CPF_CHAVE_PUBLICA, "base64"), format: "der", type: "spki" });
  return crypto.publicEncrypt({ key: chave, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(cpf)).toString("base64");
}
const texto = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
const erro = (campo, msg) => Response.json({ ok: false, campo, erro: msg }, { status: 400 });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const comPrazo = (p, ms) => Promise.race([p, esperar(ms).then(() => { throw Object.assign(new Error("prazo"), { code: "PRAZO" }); })]);

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { b = null; }
  if (!b || typeof b !== "object") return erro("geral", "Dados inválidos.");

  const nome = texto(b.nome, 120);
  const email = texto(b.email, 200).toLowerCase();
  const fone = celular(b.whatsapp);
  const cpf = String(b.cpf ?? "").replace(/\D/g, "");
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(b.id ?? "")) return erro("geral", "Dados inválidos.");
  if (nome.length < 2) return erro("nome", "Digite o seu nome.");
  if (!emailOk(email)) return erro("email", "Digite um e-mail válido.");
  if (!fone) return erro("whatsapp", "Digite um celular com DDD.");
  if (!cpfValido(cpf)) return erro("cpf", "Digite um CPF válido.");
  if (b.lgpd !== true) return erro("lgpd", "É preciso aceitar os termos.");
  for (const [c, lista] of [["faixaEtaria", KLUBS_OPCOES.faixaEtaria], ["renda", KLUBS_OPCOES.renda], ["segmento", KLUBS_OPCOES.segmento]])
    if (!lista.includes(b[c])) return erro("geral", "Faltou responder uma pergunta.");
  const r = {};
  for (const q of QUESTIONS) {
    const v = b.respostas?.["q" + q.id];
    if (q.id === 3 && v == null) { r.q3 = null; continue; } // faturamento saiu do fluxo em 23/12
    if (!q.options.some((o) => o.value === v)) return erro("geral", "Faltou responder uma pergunta.");
    r["q" + q.id] = v;
  }
  const resultado = calcular(r);

  let campos;
  try {
    campos = {
      id: [sql.UniqueIdentifier, b.id], nome: [sql.NVarChar(120), nome], email: [sql.NVarChar(180), email],
      whatsapp: [sql.VarChar(11), fone], cpf_cifrado: [sql.VarChar(400), cifrarCpf(cpf)],
      cpf_hash: [sql.Char(64), crypto.createHmac("sha256", process.env.DOMINGAO_CPF_HMAC).update(cpf).digest("hex")],
      faixa_etaria: [sql.NVarChar(60), b.faixaEtaria], renda: [sql.NVarChar(60), b.renda], segmento: [sql.NVarChar(60), b.segmento],
      origem: [sql.NVarChar(80), ORIGEM], tema_principal: [sql.VarChar(20), resultado.principal],
      top3: [sql.VarChar(100), resultado.top3.map((t) => t.tema).join(",")], lgpd_versao: [sql.VarChar(20), LGPD_VERSAO],
      utm_source: [sql.NVarChar(80), texto(b.utm?.source, 80) || null], utm_medium: [sql.NVarChar(80), texto(b.utm?.medium, 80) || null],
      utm_campaign: [sql.NVarChar(80), texto(b.utm?.campaign, 80) || null],
    };
    for (const q of QUESTIONS) campos["q" + q.id] = [sql.VarChar(20), r["q" + q.id]];
  } catch (e) {
    console.error("domingao: configuração de criptografia:", e?.code || e?.name);
    return Response.json({ ok: false, erro: "indisponivel" }, { status: 503 });
  }
  const nomes = Object.keys(campos);
  const comando = `INSERT INTO dbo.cadastros (${nomes.join(",")}) VALUES (${nomes.map((n) => "@" + n).join(",")})`;

  const gravar = async () => {
    const rq = (await pool("api")).request();
    for (const n of nomes) rq.input(n, ...campos[n]);
    await rq.query(comando);
  };

  // No máximo ~13s na base e ~10s na reserva, dentro do limite de 30s da função.
  for (let t = 0; t < 2; t++) {
    try {
      await comPrazo(gravar(), 6000);
      return Response.json({ ok: true });
    } catch (e) {
      if (e?.number === 2601 || e?.number === 2627) return Response.json({ ok: true }); // já gravado numa tentativa anterior
      console.error("domingao: falha ao gravar, tentativa", t + 1, e?.code, e?.number); // nunca loga dados da pessoa
      if (t < 1) await esperar(200 + Math.random() * 300);
    }
  }
  const dados = Object.fromEntries(nomes.map((n) => [n, campos[n][1]]));
  if (await guardarReserva(chave, b.id, { ...dados, criado_em: new Date().toISOString() })) return Response.json({ ok: true });
  return Response.json({ ok: false, erro: "indisponivel" }, { status: 503 });
}
