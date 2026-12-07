import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { Geist, Geist_Mono, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import { EmergencyProvider } from "@/context/EmergencyContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { ThemeProvider } from "@/context/ThemeContext";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const notoBengali = Noto_Sans_Bengali({ variable: "--font-noto-bengali", subsets: ["bengali"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Bharat Response | Emergency Control Room",
  description: "AI-powered disaster response and emergency management system",
};

const THEME_INIT_SCRIPT = `
  (function() {
    try {
      var theme = localStorage.getItem('bharat_response_theme');
      if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        document.documentElement.classList.add('dark');
      }
    } catch (e) {}
  })();
`;

async function NonceThemeScript() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <script
      nonce={nonce}
      dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
    />
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${notoBengali.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-background text-foreground" suppressHydrationWarning>
        <Suspense fallback={null}>
          <NonceThemeScript />
        </Suspense>
        <ThemeProvider>
          <LanguageProvider>
            <EmergencyProvider>
              {children}
            </EmergencyProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
