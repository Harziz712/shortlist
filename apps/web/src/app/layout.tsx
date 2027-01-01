import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Nav } from "@/components/frame";
import { getAccount } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Landoro. Go get it.", template: "%s, Landoro" },
  description: "Finds remote jobs that will hire from where you live, prepares a CV and letter for each one, and waits for your yes.",
};
export const viewport: Viewport = { themeColor: "#0e4632" };
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const account = await getAccount();
  return (
    <html lang="en">
      <body>
        <header className="top"><Link href="/" className="brand">Landoro</Link>{account && <Nav />}</header>
        {process.env.LANDORO_DEMO && <p className="notice small soft">Demo mode. These jobs and companies are made up.</p>}
        <main>{children}</main>
      </body>
    </html>
  );
}
