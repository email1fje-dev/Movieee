import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "CHERA — Admin Recovery",
  robots: { index: false, follow: false, noarchive: true },
};
export default function AdminRecoveryLayout({ children }: { children: React.ReactNode }) { return children; }
