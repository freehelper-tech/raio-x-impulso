/* Campanha Domingão — textos e regras compartilhadas (navegador e servidor).
   Para mudar o que a pessoa lê sobre os próximos passos, edite só aqui. */
import { calcular, CONTEUDO, DESAFIO } from "./diagnostico.js";

export const ORIGEM = "Ação Domingão com Huck"; // valor exato aceito pela Klubs
export const LGPD_VERSAO = "domingao-v1";
export const QUANDO = "A partir da semana que vem";

// Continuação da frase "A partir da semana que vem, ..."
export const PROXIMO_PASSO = "a Stone vai te chamar no WhatsApp e no e-mail com o caminho para entrar no Impulso Stone: aulas curtas, ferramentas e uma comunidade de empreendedores. Tudo de graça.";

const MOMENTO = {
  semnegocio: "tirar a ideia do papel",
  ate3m: "até 3 meses de negócio",
  "3m18m": "de 3 meses a 1 ano e meio de negócio",
  mais18m: "mais de 1 ano e meio de negócio",
};

// Frase grande da tela final, para quem já tem negócio
const TITULO = {
  preco: "Você pode estar vendendo bastante, mas ganhando menos do que deveria.",
  caixa: "Quando o dinheiro se mistura, fica difícil saber se você está crescendo.",
  vendas: "Seu negócio pode vender muito mais com mudanças simples.",
  digital: "Seu negócio ainda não está sendo visto por todo mundo que poderia comprar.",
  credito: "O crédito pode acelerar seu negócio, se vier na hora e no valor certos.",
};

// Quem respondeu "Ainda não tenho um negócio" recebe frase e plano próprios
const COMECANDO = {
  preco: { titulo: "Comece já com o preço certo.", foco: "definir um preço que dê lucro", acoes: [
    { titulo: "Dias 1 e 2 — Liste tudo que você vai gastar", texto: "Escolha um produto ou serviço para começar e anote cada custo: material, embalagem, transporte, taxas e o seu tempo." },
    { titulo: "Dias 3 e 4 — Calcule o seu primeiro preço", texto: "Fórmula simples: Custo total ÷ (1 − margem desejada). Exemplo: custo R$10, margem 40% → preço mínimo de R$16,70." },
    { titulo: "Dias 5 a 7 — Compare e pergunte", texto: "Veja quanto cobram por algo parecido na sua região e pergunte a 5 pessoas se pagariam o seu preço. Ajuste antes de lançar." },
  ] },
  caixa: { titulo: "Comece com o dinheiro organizado desde o primeiro dia.", foco: "organizar o dinheiro antes de abrir", acoes: [
    { titulo: "Dias 1 e 2 — Descubra quanto precisa para começar", texto: "Liste o que é indispensável para a primeira venda e quanto custa cada item. Deixe para depois o que não é essencial." },
    { titulo: "Dias 3 a 5 — Separe o dinheiro do negócio", texto: "Defina quanto você pode investir sem apertar as contas de casa e guarde esse valor separado, de preferência em outra conta." },
    { titulo: "Dias 6 e 7 — Prepare o seu controle", texto: "Monte uma lista simples de entradas e saídas no celular, caderno ou planilha. Anote desde o primeiro gasto." },
  ] },
  vendas: { titulo: "Sua ideia pode chegar à primeira venda.", foco: "conquistar os primeiros clientes", acoes: [
    { titulo: "Dias 1 e 2 — Escolha para quem você quer vender", texto: "Pense em uma pessoa real que precisa do que você quer oferecer. Escreva o que ela procura e quanto costuma gastar com isso." },
    { titulo: "Dias 3 a 5 — Converse com 5 possíveis clientes", texto: "Mostre a ideia para pessoas com esse perfil e pergunte o que elas mudariam. Ouça mais do que fala e anote tudo." },
    { titulo: "Dias 6 e 7 — Faça uma primeira oferta", texto: "Monte uma versão simples do produto ou serviço e ofereça para quem se interessou. Comece pequeno e aprenda com a resposta." },
  ] },
  digital: { titulo: "Comece a ser visto antes mesmo de abrir.", foco: "apresentar sua ideia para as pessoas certas", acoes: [
    { titulo: "Dias 1 e 2 — Escolha o nome e um canal", texto: "Defina como o negócio vai se chamar e crie um perfil onde seus futuros clientes já estão. Um canal bem cuidado basta para começar." },
    { titulo: "Dias 3 a 5 — Mostre os bastidores", texto: "Conte por que está começando, mostre os testes e a preparação. Não precisa de câmera boa, precisa de constância." },
    { titulo: "Dias 6 e 7 — Convide quem você conhece", texto: "Mande o perfil para amigos e conhecidos, peça opinião sincera e anote quem quer ser avisado quando você abrir." },
  ] },
  credito: { titulo: "Antes do crédito, saiba quanto você precisa para começar.", foco: "planejar o dinheiro para começar", acoes: [
    { titulo: "Dias 1 e 2 — Calcule o valor para começar", texto: "Liste só o indispensável para a primeira venda. Muitas ideias podem ser testadas com pouco dinheiro, antes de pegar emprestado." },
    { titulo: "Dias 3 a 5 — Organize seus documentos", texto: "Pesquise como formalizar o seu tipo de negócio e veja se o MEI serve para ele. Separe também seus documentos pessoais." },
    { titulo: "Dias 6 e 7 — Compare antes de decidir", texto: "Se ainda precisar de crédito, olhe o custo total (CET), não só a parcela. Veja se conseguiria pagar mesmo vendendo pouco no começo." },
  ] },
};

/** Conteúdo da tela final a partir das respostas. */
export function montarResultado(respostas) {
  const tema = calcular(respostas).principal;
  const novo = respostas.q2 === "semnegocio" ? COMECANDO[tema] : null;
  const etapas = (novo?.acoes ?? CONTEUDO[tema].acoes).map((a) => {
    const [quando, titulo] = a.titulo.split(" — ");
    const [de, ate] = quando.match(/\d/g).map(Number);
    return { quando, titulo, texto: a.texto, de, ate };
  });
  return { tema, titulo: novo?.titulo ?? TITULO[tema], foco: novo?.foco ?? DESAFIO[tema], momento: MOMENTO[respostas.q2], etapas };
}

/** Celular brasileiro: DDD + 9 dígitos. Devolve só os números, ou null. */
export function celular(v) {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.length === 13 && d.startsWith("55")) d = d.slice(2);
  return /^[1-9][1-9]9\d{8}$/.test(d) ? d : null;
}
export const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 180;
