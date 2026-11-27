import type { Metadata, Viewport } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "@fontsource/caveat/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "OTSM Event Tracker — Foire Économique Régionale Analanjirofo 2026",
  description:
    "Enregistrement des visiteurs du stand de l'Office du Tourisme de Sainte-Marie — Foire Économique Régionale Analanjirofo 2026.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#111214",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-ivory text-ink antialiased selection:bg-brand-tint selection:text-brand-ink">
        {children}
      </body>
    </html>
  );
}
