import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import "./globals.css";

// Barlow foi desenhada a partir de placas de carro e de estrada.
const texto = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--texto" });
const placa = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--placa" });

export const metadata: Metadata = {
  title: "Uniautos",
  description: "Controle de caixa da Uniautos",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#17202b" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${texto.variable} ${placa.variable}`}>
      <body>{children}</body>
    </html>
  );
}
