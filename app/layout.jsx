import "./globals.css";

export const metadata = {
  title: "Raio-X do Negócio — Impulso Stone",
  description:
    "Responda 8 perguntas rápidas e receba um diagnóstico personalizado com os principais pontos de atenção do seu negócio — e um plano simples para melhorar em 7 dias.",
  openGraph: {
    title: "Raio-X do Negócio — Impulso Stone",
    description:
      "Diagnóstico gratuito para empreendedores. Descubra o que está travando o seu negócio.",
    type: "website",
  },
};

export const viewport = {
  themeColor: "#003D28",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
