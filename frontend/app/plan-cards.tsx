import Link from "next/link";
const features = ["Unlimited QR codes", "Customer list and CSV export", "Coupons and redemption", "Birthday and monthly campaigns", "Analytics and support"];
const cards = [
  { key: "monthly", name: "Monthly", icon: "🌱", price: "₹1,499", per: "/ month", note: "Pay month by month" },
  { key: "yearly", name: "Yearly", icon: "🚀", price: "₹15,999", per: "/ year", note: "₹1,333.25 a month. You save ₹1,989.", best: true }];

// signedIn: buttons submit the surrounding billing form; otherwise they link to sign-up
export function PlanCards({ signedIn }: { signedIn?: boolean }) {
  return <div className="plans">{cards.map(c => <section key={c.key} className={c.best ? "plan best" : "plan"}>
    {c.best && <em>Best value</em>}
    <h3><span>{c.icon}</span>{c.name}</h3>
    <p className="price">{c.price}<small>{c.per}</small></p>
    <p className="note">{c.note}</p>
    <ul>{features.map(f => <li key={f}>{f}</li>)}</ul>
    {signedIn ? <button name="plan" value={c.key}>Choose {c.name.toLowerCase()}</button> : <Link className="cta" href="/register">Get started</Link>}
  </section>)}</div>;
}
