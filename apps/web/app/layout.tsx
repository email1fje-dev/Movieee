import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./christmas.css";

export const metadata: Metadata = {
  title: "CHERA — Social Messaging & Cinema · Christmas Edition",
  applicationName: "CHERA",
  description: "A festive CHERA social messaging experience for communities, servers, channels, and direct messages, with cinema as an extra."
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        {children}
        <div className="christmas-atmosphere" aria-hidden="true" />
      </body>
    </html>
  );
}
