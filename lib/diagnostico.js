/* =========================================================================
   Raio-X do Negócio — Impulso Stone
   Motor do diagnóstico (mescla): fluxo simples do Raio-X + top-3 focos.

   - Roda no cliente (page.jsx) e no servidor (api/diagnostico) sem depender
     de nada de framework.
   - Mantém as 8 perguntas originais do Raio-X.
   - Cada resposta pontua até 5 TEMAS e agrega uma "necessidade" (frase-guia,
     a profundidade herdada do diagnóstico da Stone).
   - O tema #1 vira o laudo principal (badge + título + plano de 7 dias).
   - Os 3 temas de maior pontuação viram os "focos prioritários".
========================================================================= */

/* ---------- Perguntas (rótulos só para exibição/registro) ---------- */

export const QUESTIONS = [
  {
    id: 1,
    label: "Qual é a sua maior dificuldade hoje?",
    sub: "Escolha a que mais te preocupa agora",
    prioridade: true, // usada como desempate
    options: [
      { value: "vender", letra: "A", label: "Vender mais" },
      { value: "precificar", letra: "B", label: "Precificar meu produto ou serviço" },
      { value: "organizar", letra: "C", label: "Organizar meu dinheiro" },
      { value: "divulgar", letra: "D", label: "Divulgar meu negócio" },
      { value: "credito", letra: "E", label: "Conseguir crédito" },
      { value: "tempo", letra: "F", label: "Ter tempo para aprender" },
    ],
  },
  {
    id: 2,
    // Valores alinhados 1:1 ao campo obrigatório "tempo-de-negocio" da Klubs,
    // para que a resposta sirva tanto ao laudo quanto ao cadastro da comunidade.
    label: "Há quanto tempo seu negócio existe?",
    options: [
      { value: "semnegocio", letra: "A", label: "Ainda não tenho um negócio" },
      { value: "ate3m", letra: "B", label: "Até 3 meses de negócio" },
      { value: "3m18m", letra: "C", label: "De 3 meses a 1 ano e meio de negócio" },
      { value: "mais18m", letra: "D", label: "Mais de 1 ano e meio de negócio" },
    ],
  },
  {
    id: 3,
    label: "Quanto você fatura por mês, aproximadamente?",
    options: [
      { value: "ate2k", letra: "A", label: "Até R$ 2 mil" },
      { value: "2a5k", letra: "B", label: "R$ 2 mil a R$ 5 mil" },
      { value: "5a10k", letra: "C", label: "R$ 5 mil a R$ 10 mil" },
      { value: "mais10k", letra: "D", label: "Mais de R$ 10 mil" },
      { value: "naorespondo", letra: "E", label: "Prefiro não responder" },
    ],
  },
  {
    id: 4,
    label: "Como você vende hoje?",
    options: [
      { value: "loja", letra: "A", label: "Loja física" },
      { value: "instagram", letra: "B", label: "Instagram / WhatsApp" },
      { value: "indicacao", letra: "C", label: "Indicação de clientes" },
      { value: "delivery", letra: "D", label: "Delivery / app" },
      { value: "feira", letra: "E", label: "Feira ou na rua" },
      { value: "outro", letra: "F", label: "Outro" },
    ],
  },
  {
    id: 5,
    label: "Você sabe quanto sobra de lucro em cada venda?",
    options: [
      { value: "exato", letra: "A", label: "Sei exatamente" },
      { value: "ideia", letra: "B", label: "Tenho uma ideia" },
      { value: "nao", letra: "C", label: "Não sei" },
      { value: "naosobra", letra: "D", label: "Acho que vendo, mas não sobra quase nada" },
    ],
  },
  {
    id: 6,
    label: "Você separa o dinheiro do negócio do seu dinheiro pessoal?",
    options: [
      { value: "sempre", letra: "A", label: "Sim, sempre" },
      { value: "asvez", letra: "B", label: "Às vezes misturo" },
      { value: "misturo", letra: "C", label: "Misturo tudo" },
      { value: "nemsabe", letra: "D", label: "Nem sei como separar" },
    ],
  },
  {
    id: 7,
    label: "Você sabe qual produto ou serviço te dá mais lucro?",
    options: [
      { value: "sim", letra: "A", label: "Sim" },
      { value: "maisoumenos", letra: "B", label: "Mais ou menos" },
      { value: "nao", letra: "C", label: "Não" },
      { value: "nunca", letra: "D", label: "Nunca parei para calcular" },
    ],
  },
  {
    id: 8,
    label: "Você tem algum controle de entrada e saída de dinheiro?",
    options: [
      { value: "planilha", letra: "A", label: "Sim, uso planilha, app ou caderno" },
      { value: "algumas", letra: "B", label: "Anoto algumas coisas" },
      { value: "nao", letra: "C", label: "Não controlo" },
      { value: "saldo", letra: "D", label: "Só olho o saldo da conta" },
    ],
  },
];

/* ---------- Rótulos legíveis das respostas ----------
   Converte { q3: "2a5k" } -> { q3: "R$ 2 mil a R$ 5 mil" }.
   Usado para migrar campos ao formulário da Klubs (ex.: faturamento/renda),
   já em texto legível em vez do código interno.                              */
export function rotularRespostas(respostas) {
  const out = {};
  for (const q of QUESTIONS) {
    const v = respostas?.["q" + q.id];
    if (!v) continue;
    const opt = q.options.find((o) => o.value === v);
    if (opt) out["q" + q.id] = opt.label;
  }
  return out;
}

/* ---------- Temas ---------- */

export const TEMA_INFO = {
  caixa: { titulo: "Organização financeira e fluxo de caixa", classe: "caixa" },
  preco: { titulo: "Precificação e margem", classe: "preco" },
  vendas: { titulo: "Vendas e reativação de clientes", classe: "vendas" },
  digital: { titulo: "Divulgação e presença digital", classe: "digital" },
  credito: { titulo: "Crédito e formalização", classe: "credito" },
};

// Ordem de prioridade quando há empate e a Q1 não desempata
const DESEMPATE = ["caixa", "preco", "vendas", "digital", "credito"];

// Q1 (prioridade declarada) -> tema
const Q1_TEMA = {
  vender: "vendas",
  precificar: "preco",
  organizar: "caixa",
  divulgar: "digital",
  credito: "credito",
  tempo: null,
};

/* ---------- Regras de pontuação ----------
   Cada entrada: [tema, pontos, necessidade?]                                   */

const REGRAS = {
  1: {
    vender: ["vendas", 3, "Estruturar um plano simples de vendas e reativar quem já comprou de você."],
    precificar: ["preco", 3, "Aprender a formar preço com base no custo real somado à margem que você quer."],
    organizar: ["caixa", 3, "Separar as contas do negócio e criar uma rotina simples de controle."],
    divulgar: ["digital", 3, "Montar uma rotina de conteúdo e presença nos canais onde seu cliente está."],
    credito: ["credito", 3, "Entender as linhas de crédito e o que é preciso para acessá-las com segurança."],
    tempo: [null, 0],
  },
  4: {
    loja: ["digital", 1, "Expandir a loja física para canais digitais e alcançar mais clientes."],
    feira: ["digital", 1, "Levar a feira para o digital: um canal online amplia seu alcance sem custo alto."],
    indicacao: ["vendas", 1, "Criar previsibilidade nas vendas em vez de depender só de indicação."],
  },
  5: {
    ideia: ["preco", 1, "Refinar o cálculo de margem para decidir preços com mais confiança."],
    nao: ["preco", 2, "Descobrir a margem real de cada produto — hoje ela está no escuro."],
    naosobra: ["preco", 3, "Revisar a precificação: vender muito sem sobrar é sinal de preço abaixo do custo."],
  },
  6: {
    asvez: ["caixa", 1, "Fechar as brechas onde o dinheiro pessoal e o do negócio ainda se misturam."],
    misturo: ["caixa", 2, "Separar imediatamente as contas para enxergar a saúde real do negócio."],
    nemsabe: ["caixa", 3, "Abrir uma conta só do negócio e aprender o básico de fluxo de caixa."],
  },
  7: {
    maisoumenos: ["preco", 1, "Confirmar com números qual produto realmente dá mais lucro."],
    nao: ["preco", 1, "Identificar qual produto dá mais lucro para focar esforço onde compensa."],
    nunca: ["preco", 2, "Calcular o lucro por produto pela primeira vez — hoje a decisão é no feeling."],
  },
  8: {
    algumas: ["caixa", 1, "Evoluir de anotações soltas para um controle contínuo e confiável."],
    nao: ["caixa", 2, "Começar um controle diário de entradas e saídas, mesmo que simples."],
    saldo: ["caixa", 2, "Olhar além do saldo da conta: saldo alto pode esconder prejuízo."],
  },
};

/* ---------- Cálculo ---------- */

export function calcular(respostas) {
  const scores = { caixa: 0, preco: 0, vendas: 0, digital: 0, credito: 0 };
  // necessidades[tema] = [{ pontos, texto }]
  const necessidades = { caixa: [], preco: [], vendas: [], digital: [], credito: [] };

  for (const [qid, regras] of Object.entries(REGRAS)) {
    const resp = respostas["q" + qid];
    const regra = regras[resp];
    if (!regra) continue;
    const [tema, pontos, texto] = regra;
    if (!tema) continue;
    scores[tema] += pontos;
    if (texto) necessidades[tema].push({ pontos, texto });
  }

  const q1Tema = Q1_TEMA[respostas.q1] || null;

  const temasOrdenados = Object.keys(scores)
    .filter((t) => scores[t] > 0)
    .sort((a, b) => {
      if (scores[b] !== scores[a]) return scores[b] - scores[a];
      if (a === q1Tema) return -1;
      if (b === q1Tema) return 1;
      return DESEMPATE.indexOf(a) - DESEMPATE.indexOf(b);
    });

  // fallback: se nada pontuou (respostas todas "ok"), usa a Q1 ou vendas
  if (temasOrdenados.length === 0) {
    temasOrdenados.push(q1Tema || "vendas");
  }

  const principal = temasOrdenados[0];

  const top3 = temasOrdenados.slice(0, 3).map((tema) => {
    const lista = [...necessidades[tema]].sort((a, b) => b.pontos - a.pontos);
    return {
      tema,
      titulo: TEMA_INFO[tema].titulo,
      classe: TEMA_INFO[tema].classe,
      necessidade: lista[0]?.texto || CONTEUDO[tema].necessidadePadrao,
      pontos: scores[tema],
    };
  });

  return { principal, top3, scores };
}

/* ---------- Textos de narrativa (contexto) ---------- */

export const CANAL_TEXTO = {
  loja: "loja física",
  instagram: "Instagram e WhatsApp",
  indicacao: "indicação",
  delivery: "delivery",
  feira: "feira ou na rua",
  outro: "seu canal atual",
};

export const TEMPO_TEXTO = {
  semnegocio: "Você está começando a tirar a ideia do papel",
  ate3m: "Com menos de 3 meses de negócio",
  "3m18m": "Com alguns meses a mais de um ano de negócio",
  mais18m: "Com mais de 1 ano e meio de experiência",
};

/* ---------- Opções oficiais dos campos obrigatórios da Klubs ----------
   Valores exatos aceitos pela API (GET /custom-fields). Usados no passo de
   entrada na comunidade. Se a Klubs alterar as opções, atualizar aqui.       */
export const KLUBS_OPCOES = {
  origem: [
    "Não, não vim de nenhuma organização da Rede Instituto Stone",
    "Vim pelo Instagram",
    "Ação Domingão com Huck",
    "Anderson Jedai",
    "Avilon",
    "Banco Pérola",
    "Conecta Migra",
    "Convenção Batista de São Paulo",
    "Empreende Aí",
    "Freehelper",
    "Gerando Falcões",
    "INOVAS Amazônia",
    "Instituto da Providência",
    "Instituto Focus Têxtil",
    "Instituto Marias",
    "Instituto Soul do Monte",
    "Instituto Verde Escola",
    "ONG Despertar",
    "Recomeçar",
    "Rede Muda Mundo",
    "Rede Mulher Empreendedora",
    "SPM-Rio",
    "Stone Castanhal - PA",
    "Stone Nova Cruz - RN",
    "Stone São Félix do Xingu - PA",
    "Novo Airão",
  ],
  faixaEtaria: [
    "Até 18 anos",
    "19 a 24 anos",
    "25 a 34 anos",
    "35 a 44 anos",
    "45 a 54 anos",
    "55 a 64 anos",
    "Acima de 65 anos",
  ],
  renda: [
    "Até R$2.000",
    "R$2.000 a R$5.000",
    "R$5.000 a R$10.000",
    "R$10.000 a R$20.000",
    "Acima de R$20.000",
  ],
  segmento: [
    "Alimentação",
    "Beleza e estética",
    "Moda",
    "Tecnologia",
    "Serviços",
    "Educação",
    "Saúde e bem-estar",
    "Comércio",
    "Pet-shop e serviços para pets",
    "Eventos e festas",
    "Outro (especifique)",
  ],
};

/* ---------- Perguntas de perfil (integradas ao diagnóstico) ----------
   Coletadas como perguntas normais do fluxo (não formulário), mas alimentam
   os custom_fields obrigatórios da Klubs. Opções = valores exatos da Klubs.  */
export const PERFIL = [
  {
    field: "faixaEtaria",
    label: "Qual a sua faixa de idade?",
    sub: "Isso ajuda a personalizar sua jornada",
    options: KLUBS_OPCOES.faixaEtaria,
  },
  {
    field: "renda",
    label: "Qual a sua faixa de renda mensal?",
    options: KLUBS_OPCOES.renda,
  },
  {
    field: "segmento",
    label: "Qual o segmento do seu negócio?",
    options: KLUBS_OPCOES.segmento,
  },
  {
    field: "origem",
    label: "Como você chegou até aqui?",
    sub: "De qual lugar ou organização você veio",
    options: KLUBS_OPCOES.origem,
  },
];

/* ---------- Validação de CPF (formato + dígitos verificadores) ---------- */
export function cpfValido(cpf) {
  const s = String(cpf || "").replace(/\D/g, "");
  if (s.length !== 11 || /^(\d)\1{10}$/.test(s)) return false;
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += parseInt(s[i]) * (10 - i);
  let d1 = (soma * 10) % 11;
  if (d1 === 10) d1 = 0;
  if (d1 !== parseInt(s[9])) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += parseInt(s[i]) * (11 - i);
  let d2 = (soma * 10) % 11;
  if (d2 === 10) d2 = 0;
  return d2 === parseInt(s[10]);
}

/* ---------- Conteúdo do laudo por tema ---------- */

export const CONTEUDO = {
  preco: {
    badge: "⚠️ Ponto de atenção: Precificação",
    necessidadePadrao: "Formar preço com base no custo real somado à margem desejada.",
    titulo: (nome) =>
      `${nome}, você pode estar vendendo bastante mas <em>ganhando menos do que deveria</em>.`,
    desc: (tempo, canal) => [
      `${tempo}, é muito comum focar em vender mais sem perceber que o preço não cobre todos os custos. Quem vende por ${canal} enfrenta ainda mais esse desafio: é fácil dar desconto ou cobrar menos do que precisa para não perder o cliente.`,
      `O problema não é quantidade de vendas — é margem. Quando o preço está errado, quanto mais você vende, mais você perde. A boa notícia: pequenos ajustes de preço têm impacto enorme no lucro. Vamos resolver isso juntos.`,
    ],
    acoes: [
      { titulo: "Dias 1 e 2 — Liste todos os seus custos reais", texto: "Anote tudo que entra no custo: matéria-prima, embalagem, taxa da maquininha ou do app, seu tempo, luz, aluguel. Muita gente esquece partes importantes do custo." },
      { titulo: "Dias 3 e 4 — Calcule o preço mínimo necessário", texto: "Fórmula simples: Custo total ÷ (1 − margem desejada). Exemplo: custo R$10, margem 40% → preço mínimo de R$16,70. Compare com o que você cobra hoje." },
      { titulo: "Dias 5 a 7 — Teste o preço ajustado com clientes reais", texto: "Escolha seu produto mais vendido, aplique o novo preço e ofereça para 3 a 5 clientes. Monitore a reação. Um ajuste pequeno pode fazer grande diferença no que sobra no final do mês." },
    ],
  },

  caixa: {
    badge: "⚠️ Ponto de atenção: Organização Financeira",
    necessidadePadrao: "Separar contas e criar uma rotina simples de controle de caixa.",
    titulo: (nome) =>
      `${nome}, quando o dinheiro se mistura, <em>fica impossível saber se você está crescendo ou só girando</em>.`,
    desc: (tempo) => [
      `${tempo}, misturar o dinheiro do negócio com o pessoal é um dos erros mais comuns — e mais silenciosos. Você paga conta da casa com o dinheiro do negócio sem perceber, e no fim do mês não sobra nada sem saber exatamente o porquê.`,
      `A boa notícia: organizar é mais simples do que parece. Não precisa de contador, não precisa de software caro. Em 7 dias você consegue ter clareza total sobre o que entra e o que sai no seu negócio.`,
    ],
    acoes: [
      { titulo: "Dias 1 e 2 — Separe as contas agora", texto: "Abra uma conta separada só para o negócio — dá para fazer pelo celular, sem custo. A partir de hoje, todo dinheiro do negócio entra e sai só por ali. Simples assim." },
      { titulo: "Dias 3 a 5 — Registre entradas e saídas todo dia", texto: "Anote tudo que entrou e tudo que saiu, de preferência no mesmo dia. Pode ser no celular, caderno ou planilha. O hábito de 5 minutos por dia muda tudo." },
      { titulo: 'Dias 6 e 7 — Defina o seu "salário"', texto: "Decida um valor fixo que você vai retirar por mês para seus gastos pessoais. Só esse valor vai para sua conta pessoal. O resto fica no negócio para crescer." },
    ],
  },

  vendas: {
    badge: "⚠️ Ponto de atenção: Vendas e Divulgação",
    necessidadePadrao: "Reativar clientes e criar previsibilidade nas vendas.",
    titulo: (nome) =>
      `${nome}, seu negócio tem potencial para <em>vender muito mais com mudanças simples</em>.`,
    desc: (tempo, canal) => [
      `${tempo}, muita gente acha que vender mais exige gastar mais com propaganda. Mas na maioria dos casos, as maiores oportunidades estão nos clientes que você já tem — e na forma como você apresenta o que vende.`,
      `Quem vende por ${canal} tem um canal poderoso. O que falta é ativar os clientes certos, na hora certa, com a mensagem certa. Isso é exatamente o que vamos trabalhar nos próximos 7 dias.`,
    ],
    acoes: [
      { titulo: "Dias 1 e 2 — Reative quem já comprou de você", texto: "Pegue sua lista de contatos e mande mensagem para quem já comprou de você. Uma oferta exclusiva para clientes antigos gera vendas rápidas com custo zero — e eles já confiam em você." },
      { titulo: "Dias 3 a 5 — Crie uma oferta com prazo curto", texto: "Monte uma promoção válida por 24 a 48 horas. Prazo curto cria urgência. Pode ser desconto, brinde, entrega grátis ou condição especial. Anuncie nos seus canais." },
      { titulo: "Dias 6 e 7 — Mostre prova social", texto: "Poste um depoimento de cliente satisfeito, um antes e depois, ou mostre o produto sendo usado de verdade. Quem vê que outras pessoas compram e aprovam, compra também." },
    ],
  },

  digital: {
    badge: "⚠️ Ponto de atenção: Divulgação e Presença Digital",
    necessidadePadrao: "Criar uma rotina de conteúdo e presença nos canais do seu cliente.",
    titulo: (nome) =>
      `${nome}, seu negócio ainda não está sendo <em>visto por todo mundo que poderia comprar</em>.`,
    desc: (tempo, canal) => [
      `${tempo}, divulgar não é sobre postar muito — é sobre aparecer para as pessoas certas, com constância. Quem depende de ${canal} costuma alcançar sempre as mesmas pessoas, e o negócio para de crescer sem que se perceba o porquê.`,
      `A boa notícia: presença digital não exige dinheiro, exige método. Com uma rotina simples de conteúdo e os canais certos, você amplia seu alcance nos próximos 7 dias — sem depender de anúncio pago.`,
    ],
    acoes: [
      { titulo: "Dias 1 e 2 — Escolha 1 canal e organize o perfil", texto: "Não tente estar em tudo. Escolha o canal onde seu cliente já está (Instagram ou WhatsApp, normalmente), coloque foto, descrição clara do que você vende e como comprar." },
      { titulo: "Dias 3 a 5 — Poste com um propósito por dia", texto: "Alterne 3 tipos de post: o que você vende, prova de que funciona (cliente usando) e bastidor (como é feito). Não precisa de câmera boa — precisa de constância." },
      { titulo: "Dias 6 e 7 — Chame para a ação", texto: "Todo post precisa dizer o que fazer: 'chama no WhatsApp', 'link na bio', 'comenta EU QUERO'. Facilite ao máximo o caminho entre ver e comprar." },
    ],
  },

  credito: {
    badge: "⚠️ Ponto de atenção: Crédito e Formalização",
    necessidadePadrao: "Entender as linhas de crédito e organizar o negócio para acessá-las.",
    titulo: (nome) =>
      `${nome}, o crédito pode <em>acelerar seu negócio — se vier na hora e no valor certos</em>.`,
    desc: (tempo) => [
      `${tempo}, crédito é uma ferramenta poderosa, mas perigosa quando entra sem planejamento. Pegar dinheiro sem saber a margem e o fluxo de caixa é a receita mais comum para a dívida virar uma bola de neve.`,
      `A boa notícia: com o negócio minimamente organizado e formalizado, você acessa linhas mais baratas e usa o crédito para crescer, não para tapar buraco. Vamos preparar o terreno nos próximos 7 dias.`,
    ],
    acoes: [
      { titulo: "Dias 1 e 2 — Descubra para que você precisa do crédito", texto: "Crédito para comprar estoque que gira rápido é investimento. Crédito para pagar conta atrasada é armadilha. Defina com clareza o destino do dinheiro antes de buscar." },
      { titulo: "Dias 3 a 5 — Organize os números que o banco pede", texto: "Separe faturamento dos últimos meses, custos e, se tiver, CNPJ ativo. Negócio formalizado e com números na mão consegue juros bem menores." },
      { titulo: "Dias 6 e 7 — Compare linhas antes de assinar", texto: "Cheque o custo total (CET), não só a parcela. Compare microcrédito, cooperativas e bancos. Simule se a parcela cabe no seu caixa mesmo em um mês fraco." },
    ],
  },
};

/* ---------- Desafio curto por tema (para o roadmap) ---------- */
export const DESAFIO = {
  caixa: "organizar suas finanças",
  preco: "acertar seus preços e sua margem",
  vendas: "vender mais e com constância",
  digital: "aparecer e atrair mais clientes",
  credito: "usar crédito com segurança",
};

/* ---------- Monta o laudo pronto para exibição (foco único) ----------
   Os vídeos do laudo vêm de lib/conteudos.js (montarTrilha).                */

export function montarLaudo(nome, respostas, resultado) {
  const t = resultado.principal;
  const c = CONTEUDO[t];
  return {
    tema: t,
    badge: c.badge,
    classe: TEMA_INFO[t].classe,
    titulo: c.titulo(nome),
    resumo: c.necessidadePadrao, // linha curta e direta
    desafio: DESAFIO[t] || "crescer",
    acoes: c.acoes,
    top3: resultado.top3,
  };
}
