import { notFound } from "next/navigation";
import Link from "next/link";
import { admin, qrInfo, wording } from "@backend/lib/admin";
import { sendCode, checkCode, join } from "@backend/actions/join";
const messages: Record<string, string> = {
  phone: "Enter a valid 10-digit Indian mobile number.", nosms: "Phone verification is not available yet. Please ask at the counter.",
  limit: "Too many codes requested. Try again in an hour.", code: "That code is wrong or expired.",
  details: "Could not register. Check your details; you must be 18 or older. If it has been a while, verify your number again." };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string; token: string }>; searchParams: Promise<{ step?: string; m?: string }> }) {
  const { slug, token } = await params, { step, m } = await searchParams;
  const info = await qrInfo(token);
  if (!info || info.b.slug !== slug) notFound();
  const { b, qr } = info;
  if (!step && !m) await admin().from("qr_scan_events").insert({ business_id: qr.business_id, qr_id: qr.id });
  const hidden = <><input type="hidden" name="slug" value={slug} /><input type="hidden" name="token" value={token} /></>;
  const adultBy = new Date(); adultBy.setFullYear(adultBy.getFullYear() - 18);
  return <main className="auth" style={{ borderTop: `6px solid ${b.brand_color}` }}>
    <p>{b.name}</p><h1>{b.welcome_heading || "Scan the QR to get flat 5% discount"}</h1>
    <p>{b.welcome_text || "Join our community, enjoy exclusive rewards and receive a special birthday treat."}</p>
    {m && <p role="alert">{messages[m]}</p>}
    {step === "details" ? <form action={join}>{hidden}
      <label>Full name<input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Date of birth (for your birthday treat; 18+ only)<input name="dob" type="date" required min="1900-01-02" max={adultBy.toISOString().slice(0, 10)} /></label>
      <label className="check"><input name="consent" type="checkbox" /><span>{wording(b.name)} (Optional. You get your discount either way.)</span></label>
      <button>Get my coupon</button></form>
    : step === "code" ? <form action={checkCode}>{hidden}<label>6-digit code<input name="code" inputMode="numeric" pattern="[0-9]{6}" required autoComplete="one-time-code" /></label><button>Verify number</button></form>
    : <form action={sendCode}>{hidden}<label>Mobile number<input name="phone" type="tel" required autoComplete="tel" /></label><button>Send code</button></form>}
    <p><Link href="/privacy">How your data is used</Link></p></main>;
}
