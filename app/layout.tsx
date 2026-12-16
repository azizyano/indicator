import "@fontsource-variable/inter";
import "./globals.css";
import { origin } from "@/lib/security/env";
import type { Metadata } from "next";
export const metadata: Metadata = {
  metadataBase: new URL(origin()),
  title: {
    default: "SwanClock AI · Systemic risk monitor",
    template: "%s · SwanClock AI",
  },
  description:
    "Detect emerging risks. Understand market anomalies. Stay informed.",
  openGraph: { images: ["/preview"] },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
