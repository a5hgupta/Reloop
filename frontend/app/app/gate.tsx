"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function Gate({ expired, children }: { expired: boolean; children: React.ReactNode }) {
  const path = usePathname();
  // billing to pay, redeem to honour issued coupons, support to get help
  if (!expired || /^\/app\/(billing|redeem|support)/.test(path)) return <>{children}</>;
  return <main className="auth"><h1>Your free trial or plan has ended</h1><p>Subscribe to keep collecting customers and sending offers. Your data is safe.</p><p><Link className="cta" href="/app/billing">Subscribe now</Link></p></main>;
}
