import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import "./globals.css";

// Self-hosted at build time by next/font: staff browsers never call Google.
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  weight: ["400", "700", "800"],
  variable: "--font-atkinson",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Staff Portal · DEI", template: "%s · DEI Staff Portal" },
  description: "Directorate for Ethics and Integrity staff portal",
  robots: { index: false, follow: false },
  icons: { icon: "/dei-mark.png" },
};

export const viewport: Viewport = { themeColor: "#1a1a17", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB" className={atkinson.variable}>
      <body>{children}</body>
    </html>
  );
}
