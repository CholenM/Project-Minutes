import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "Miss Minutes — Automated Meeting Minutes",
  description:
    "Record meetings, transcribe with Google AI Studio STT, format with Gemini LLM, export to PDF, save to Google Drive, and share to Messenger.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0c0c0f] text-zinc-100 antialiased selection:bg-amber-500/30 selection:text-amber-100">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
