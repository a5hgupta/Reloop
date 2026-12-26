import { Nav } from "../ui";
import { notFound } from "next/navigation";
import { isSuperAdmin } from "@backend/lib/supabase";
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!(await isSuperAdmin())) notFound();
  return <><Nav items={[["/admin", "Restaurants", "🏪"], ["/admin/revenue", "Overview", "📊"], ["/admin/finance", "Usage and profit", "🧮"], ["/admin/support", "Support", "🛟"], ["/admin/audit", "Audit log", "🧾"], ["/admin/whatsapp", "WhatsApp", "💬"]]} />{children}</>;
}
