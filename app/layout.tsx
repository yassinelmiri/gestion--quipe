import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gestion Équipe | Pilotage des centres",
  description: "Espace professionnel pour gérer les centres, les équipes, les postes et les affectations.",
  applicationName: "Gestion Équipe",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
