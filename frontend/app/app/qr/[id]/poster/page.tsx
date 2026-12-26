import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { db } from "@backend/lib/supabase";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await db();
  const [{ data }, offer] = await Promise.all([supabase.from("qr_codes").select("name,token,business_id,businesses(name,slug)").eq("id", (await params).id).eq("active", true).maybeSingle(),
    supabase.from("offers").select("percent").eq("kind", "registration").maybeSingle()]);
  if (!data) notFound();
  const b = data.businesses as unknown as { name: string; slug: string };
  const svg = await QRCode.toString(`${process.env.APP_URL}/join/${b.slug}/${data.token}`, { type: "svg", margin: 4 });
  return <main className="poster"><h1>Scan the QR to get flat {offer.data?.percent ?? 5}% discount</h1><div dangerouslySetInnerHTML={{ __html: svg }} />
    <h2>{b.name}</h2><p>{data.name}. Print this page with your browser (Ctrl+P).</p></main>;
}
