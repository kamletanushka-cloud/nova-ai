import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nova — Cosmic AI Chatbot by Tanushka Kamle",
  description:
    "Nova is a friendly AI chatbot powered by Google Gemini, built with Next.js by Tanushka Kamle. Movie, beauty and code modes included.",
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