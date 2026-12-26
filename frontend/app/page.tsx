import Link from "next/link";
export default function Home() {
  return <main><header><strong>Reloop</strong><span className="row"><Link href="/pricing">Pricing</Link><Link href="/login">Log in</Link></span></header>
    <h1 className="hero">Turn one visit into the next one.</h1>
    <p>Customers scan a QR code at your table, join for a discount, and come back for a birthday treat or this month’s offer.</p>
    <ol className="loop"><li>They scan your QR code</li><li>They get 5% off for joining</li><li>With their consent, you send offers on WhatsApp</li><li>They return and redeem at your counter</li></ol>
    <p><Link className="cta" href="/register">Register your restaurant</Link></p>
    <footer className="row"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></footer></main>;
}
