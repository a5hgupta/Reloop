import Link from "next/link";
import { db } from "@backend/lib/supabase";
import { CampaignForm } from "./form";
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data, error } = await (await db()).from("campaigns").select("id,name,status").order("created_at", { ascending: false });
  if (error) return <main><p role="alert">Could not load campaigns.</p></main>;
  return <main><h1>Campaigns</h1>{m === "fail" && <p role="alert">Could not save the draft. Check the values.</p>}
    {data.length === 0 ? <p>No campaigns yet. Create your first one below.</p> : <ul>{data.map(c => <li key={c.id} className="row"><Link href={`/app/campaigns/${c.id}`}>{c.name}</Link><span>{c.status}</span></li>)}</ul>}
    <h2>New campaign</h2><CampaignForm /></main>;
}
