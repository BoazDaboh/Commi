import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { PreferenceCatalogProvider } from "@/components/PreferenceCatalog";
import { UserDataSync } from "@/components/UserDataSync";
import StorageNotice from "@/components/StorageNotice";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Commi | Find your community",
  description:
    "Find your kind of neighbourhood in Nigeria. Commi is being built to help you explore cities through your priorities, from power supply and road access to your daily commute.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body><UserDataSync><PreferenceCatalogProvider>{children}<StorageNotice /></PreferenceCatalogProvider></UserDataSync></body>
    </html>
  );
}
