/* =========================================================================
   Raio-X do Negócio — mapa arquétipo → vídeos da comunidade (Klubs)

   Catálogo lido em comunidade.impulsostone.com.br/conteudos (27/08/2026):
   12 trilhas, 54 vídeos, links verificados. Duas rotas convivem:
     /p/{trilha}/{n}  -> vídeo dentro de uma trilha
     /v/{slug}        -> vídeo avulso
   Por isso o campo é `url` (path pronto), não um slug montado por template.

   Como o laudo monta a lista (6 slots):
     1–3  âncoras do plano de 7 dias (uma por bloco, sempre a mais curta)
     4–5  primeiro vídeo do núcleo dos outros dois focos do top-3
     6    aprofundamento do tema principal ("quando tiver mais tempo")
   Gatilhos: certas respostas promovem um vídeo ao topo (sem duplicar).
   Exceção: Q1 = "tempo" corta para 4 itens de até 6 min, sem slot 6.
========================================================================= */

// bloco: 1 = dias 1–2 · 2 = dias 3–5 · 3 = dias 6–7 · null = complemento
export const NUCLEO = {
  caixa: [
    { url: "/p/formacao-empreendedora/14", titulo: "Finanças Pessoais x Finanças do Negócio", min: 6, bloco: 1 },
    { url: "/p/financas-no-verde-prevencao-ao-endividamento/2", titulo: "O Básico do Fluxo de Caixa", min: 2, bloco: 2 },
    { url: "/p/formacao-empreendedora/15", titulo: "Organize as Finanças do Seu Negócio", min: 3, bloco: 3 },
    { url: "/p/financas-no-verde-prevencao-ao-endividamento/3", titulo: "Como Organizar Custos e Despesas", min: 2, bloco: 2 },
    { url: "/p/financas-no-verde-prevencao-ao-endividamento/4", titulo: "Como Ter Uma Reserva de Emergência", min: 2, bloco: 3 },
    { url: "/p/formacao-empreendedora/13", titulo: "Contabilidade na Prática", min: 5, bloco: null },
  ],
  preco: [
    { url: "/p/financas-no-verde-prevencao-ao-endividamento/3", titulo: "Como Organizar Custos e Despesas", min: 2, bloco: 1 },
    { url: "/p/formacao-empreendedora/12", titulo: "Como Precificar Seu Produto ou Serviço", min: 4, bloco: 2 },
    { url: "/v/venda-melhor-tecnicas-na-pratica", titulo: "Venda Melhor: Técnicas na Prática", min: 3, bloco: 3 },
    { url: "/p/como-vender-online-por-andre-dias/4", titulo: "Precificação", min: 13, bloco: 2 },
    { url: "/p/formacao-empreendedora/13", titulo: "Contabilidade na Prática", min: 5, bloco: null },
  ],
  vendas: [
    { url: "/p/formacao-empreendedora/7", titulo: "O Poder das Indicações", min: 3, bloco: 1 },
    { url: "/v/venda-melhor-tecnicas-na-pratica", titulo: "Venda Melhor: Técnicas na Prática", min: 3, bloco: 2 },
    { url: "/v/a-jornada-ate-a-compra", titulo: "A Jornada até a Compra", min: 5, bloco: 3 },
    { url: "/v/como-criar-um-plano-de-vendas", titulo: "Como Criar um Plano de Vendas", min: 5, bloco: null },
    { url: "/p/formacao-empreendedora/6", titulo: "Conheça Seus Concorrentes", min: 8, bloco: null },
  ],
  digital: [
    { url: "/p/formacao-empreendedora/9", titulo: "Como Vender pelas Redes Sociais", min: 5, bloco: 1 },
    { url: "/v/a-jornada-ate-a-compra", titulo: "A Jornada até a Compra", min: 5, bloco: 2 },
    { url: "/v/venda-melhor-tecnicas-na-pratica", titulo: "Venda Melhor: Técnicas na Prática", min: 3, bloco: 3 },
    { url: "/p/como-vender-online-por-andre-dias/1", titulo: "A Importância da Presença no Digital", min: 31, bloco: 1 },
  ],
  credito: [
    { url: "/p/financas-no-verde-prevencao-ao-endividamento/1", titulo: "Quando Tomar Crédito", min: 2, bloco: 1 },
    { url: "/p/formacao-empreendedora/15", titulo: "Organize as Finanças do Seu Negócio", min: 3, bloco: 2 },
    { url: "/p/formacao-empreendedora/17", titulo: "Encontre a Formalização Certa para Você", min: 4, bloco: 2 },
    { url: "/p/financas-no-verde-prevencao-ao-endividamento/5", titulo: "Benefícios de Formalizar o Seu Negócio", min: 2, bloco: null },
    { url: "/p/formacao-empreendedora/18", titulo: "MEI na Prática", min: 3, bloco: null },
    { url: "/p/formacao-empreendedora/16", titulo: "Formalize Seu Negócio com Segurança", min: 4, bloco: null },
  ],
};

export const APROFUNDAMENTO = {
  caixa: { url: "/p/seu-negocio-comeca-nas-financas/1", titulo: "Gestão Financeira Descomplicada — Aula 1", min: 25 },
  preco: { url: "/p/financas-do-negocio-na-pratica-por-rodrigo-financas/4", titulo: "Como Definir Preços que Geram Lucro", min: 64 },
  vendas: { url: "/p/como-vender-online-por-andre-dias/6", titulo: "Impulsionando a Venda", min: 19 },
  digital: { url: "/p/como-vender-online-por-andre-dias/2", titulo: "Ferramentas Para Seu Negócio Se Digitalizar", min: 22 },
  credito: { url: "/p/financas-do-negocio-na-pratica-por-rodrigo-financas/5", titulo: "Quanto Seu Negócio Precisa Faturar?", min: 40 },
};

// Respostas que forçam um vídeo ao topo, independentemente do arquétipo.
// (valores conferidos com QUESTIONS em lib/diagnostico.js)
export const GATILHOS = [
  { quando: (r) => r.q5 === "naosobra", url: "/p/raio-x-do-endividamento-por-rodrigo-financas/1", titulo: "Diagnóstico do Endividamento — Aula 01", min: 68 },
  { quando: (r) => r.q6 === "nemsabe", url: "/p/formacao-empreendedora/14", titulo: "Finanças Pessoais x Finanças do Negócio", min: 6 },
  { quando: (r) => r.q8 === "saldo", url: "/p/financas-no-verde-prevencao-ao-endividamento/2", titulo: "O Básico do Fluxo de Caixa", min: 2 },
  { quando: (r) => r.q7 === "nunca", url: "/p/financas-do-negocio-na-pratica-por-rodrigo-financas/4", titulo: "Como Definir Preços que Geram Lucro", min: 64 },
  { quando: (r) => ["loja", "feira"].includes(r.q4), url: "/p/como-vender-online-por-andre-dias/1", titulo: "A Importância da Presença no Digital", min: 31 },
  { quando: (r) => r.q4 === "indicacao", url: "/v/como-criar-um-plano-de-vendas", titulo: "Como Criar um Plano de Vendas", min: 5 },
];

const BLOCO_LABEL = { 1: "Dias 1–2", 2: "Dias 3–5", 3: "Dias 6–7" };

/**
 * Monta a lista de vídeos do laudo (paths relativos à comunidade).
 * @param respostas  {q1..q8}
 * @param principal  tema principal ("caixa"...)
 * @param topTres    array de temas do top-3 (inclui o principal)
 * @returns [{url, titulo, min, label}]  (máx. 6; 4 se Q1="tempo")
 */
export function montarTrilha(respostas, principal, topTres) {
  const semTempo = respostas.q1 === "tempo";
  const lista = [];

  // slots 1–3: uma âncora por bloco do plano, a mais curta de cada
  for (const bloco of [1, 2, 3]) {
    const a = (NUCLEO[principal] || [])
      .filter((v) => v.bloco === bloco)
      .sort((x, y) => x.min - y.min)[0];
    if (a) lista.push({ ...a, label: BLOCO_LABEL[bloco] });
  }

  // slots 4–5: primeiro vídeo do núcleo dos outros dois focos
  for (const tema of (topTres || []).filter((t) => t !== principal).slice(0, 2)) {
    const v = NUCLEO[tema]?.[0];
    if (v && !lista.some((x) => x.url === v.url)) lista.push({ ...v, label: "Bônus" });
  }

  // slot 6: aprofundamento do principal (some quando falta tempo)
  if (!semTempo && APROFUNDAMENTO[principal]) {
    lista.push({ ...APROFUNDAMENTO[principal], label: "Quando tiver mais tempo" });
  }

  // gatilhos: promovem ao topo, sem duplicar
  for (const g of GATILHOS) {
    if (!g.quando(respostas)) continue;
    const i = lista.findIndex((v) => v.url === g.url);
    if (i > -1) lista.splice(i, 1);
    lista.unshift({ url: g.url, titulo: g.titulo, min: g.min, label: "Comece por este" });
  }

  return semTempo ? lista.filter((v) => v.min <= 6).slice(0, 4) : lista.slice(0, 6);
}
