import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "Project Minutes — Automated Meeting Minutes",
  description:
    "Record or upload meetings, generate structured meeting minutes with Gemini AI, and export clean PDFs.",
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
