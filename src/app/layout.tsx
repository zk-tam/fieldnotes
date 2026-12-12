import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "../style.css";

const inter = localFont({
  src: "../../public/Inter.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "The CTO Handbook · Fieldnotes",
  description: "A practical handbook for technical founders.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/192.png", apple: "/192.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
