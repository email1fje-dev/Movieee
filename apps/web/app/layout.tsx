import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CHERA — Social Messaging & Cinema",
  applicationName: "CHERA",
  description: "CHERA is a social messaging platform for communities, servers, channels, and direct messages, with watch-together cinema as an extra experience."
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
