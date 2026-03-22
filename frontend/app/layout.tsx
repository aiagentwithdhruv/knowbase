import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KnowBase — Enterprise AI Knowledge Copilot",
  description:
    "AI-powered knowledge management platform for enterprise teams. Search, chat, and surface institutional knowledge instantly.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
