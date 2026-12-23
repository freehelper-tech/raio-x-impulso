/* Campanha Domingão — textos e regras compartilhadas (navegador e servidor).
   Para mudar o que a pessoa lê sobre os próximos passos, edite só aqui. */
export const ORIGEM = "Ação Domingão com Huck"; // valor exato aceito pela Klubs
export const LGPD_VERSAO = "domingao-v1";
export const QUANDO = "A partir da semana que vem";

export const PROXIMOS = [
  { titulo: "Guarde o seu diagnóstico", texto: "Baixe em PDF e comece hoje o primeiro passo do seu plano." },
  { titulo: "Fique de olho no WhatsApp e no e-mail", texto: `${QUANDO}, a Stone vai te mandar mensagens com o caminho para entrar no Impulso Stone.` },
  { titulo: "Aproveite o seu presente", texto: "Aulas curtas, ferramentas e uma comunidade de empreendedores. Tudo de graça." },
];

/** Celular brasileiro: DDD + 9 dígitos. Devolve só os números, ou null. */
export function celular(v) {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.length === 13 && d.startsWith("55")) d = d.slice(2);
  return /^[1-9][1-9]9\d{8}$/.test(d) ? d : null;
}
export const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 180;
