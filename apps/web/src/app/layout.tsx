import type { Metadata } from "next";
import Link from "next/link";
import { Nav, SearchButton } from "@/components/frame";
import { approvedToday, getAccount } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = { title: "Shortlist", description: "Finds jobs open to you and prepares each application for your approval." };
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const account = await getAccount();
  const today = account ? await approvedToday(account) : 0;
  return (
    <html lang="en">
      <body>
        <div className="top">
          <Link href="/" className="brand">Shortlist</Link>
          <Nav />
          {account && (
            <div className="search">
              <span className="small soft nowrap">{today} of {account.dailyLimit} approved today</span>
              <SearchButton />
            </div>
          )}
        </div>
        {process.env.SHORTLIST_DEMO && <p className="notice small">Demo mode. These jobs and companies are made up.</p>}
        <main>{children}</main>
      </body>
    </html>
  );
}
