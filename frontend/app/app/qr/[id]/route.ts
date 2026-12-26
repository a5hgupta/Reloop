import QRCode from "qrcode";
import { db } from "@backend/lib/supabase";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await db();
  // RLS limits this to the caller's own codes
  const { data } = await supabase.from("qr_codes").select("token,businesses(slug)").eq("id", (await params).id).maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });
  const { slug } = data.businesses as unknown as { slug: string };
  const png = await QRCode.toBuffer(`${process.env.APP_URL}/join/${slug}/${data.token}`, { width: 1200, margin: 4 });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Content-Disposition": `attachment; filename="qr-${slug}.png"` } });
}
