import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Nav } from "@/components/frame";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Landoro", template: "%s, Landoro" },
  description: "Finds jobs open to you and prepares each application for your approval.",
};
export const viewport: Viewport = { themeColor: "#0e4632" };
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top"><Link href="/" className="brand">Landoro</Link><Nav /></header>
        {process.env.LANDORO_DEMO && <p className="notice small soft">Demo mode. These jobs and companies are made up.</p>}
        <main>{children}</main>
      </body>
    </html>
  );
}
