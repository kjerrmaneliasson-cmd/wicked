import type { Metadata } from "next";
import { DM_Sans, Fraunces, Manrope } from "next/font/google";
import { ThemeBoot } from "@/components/theme/ThemeBoot";
import { AppStoreProvider } from "@/data/store";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Wicked Business",
  description:
    "Affärssystemets kontrollrum för svenska hantverkare — förstå företaget på sekunder.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="sv"
      className={`${manrope.variable} ${dmSans.variable} ${fraunces.variable} h-full`}
    >
      <body className="min-h-full antialiased">
        <ThemeBoot />
        <AppStoreProvider>{children}</AppStoreProvider>
      </body>
    </html>
  );
}
