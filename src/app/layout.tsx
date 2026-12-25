import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "MsbAlfa Plastik | ERP Yönetim Paneli",
  description: "Çok modüllü kurumsal ERP panel tasarım iskeleti",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className={inter.variable}>
      <body className="min-h-screen bg-slate-50 text-slate-800 antialiased font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
