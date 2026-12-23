import { redirect } from "next/navigation";
import Fluxo from "./Fluxo";

export const metadata = {
  title: "Raio-X do Negócio — Impulso Stone",
  description: "Responda perguntas rápidas e receba um diagnóstico gratuito com um plano de 7 dias para o seu negócio.",
  robots: { index: false },
};

// Chave da campanha: DOMINGAO_MODO=klubs manda este link para o fluxo da raiz
// (que cria a conta na hora). A página é estática: mudar exige novo deploy.
export default function Page() {
  if (process.env.DOMINGAO_MODO === "klubs") redirect("/");
  return <Fluxo />;
}
