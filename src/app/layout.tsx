import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MyPoke.Trade",
  description: "AI-assisted Pokémon TCG collection and trade helper",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
