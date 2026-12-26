import Link from "next/link";
import { register } from "@backend/actions/dashboard";
const messages: Record<string, string> = {
  sent: "Check your email and open the confirmation link in this browser.",
  invalid: "Enter a restaurant name and a password of at least 10 characters.",
  fail: "Could not create the account. Try again in a few minutes." };
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  return <main className="auth"><h1>Register your restaurant</h1>
    {m && <p role="alert">{messages[m]}</p>}
    <form action={register}>
      <label>Restaurant name<input name="name" required minLength={2} maxLength={120} /></label>
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" required minLength={10} /></label>
      <button>Create account</button>
    </form><p><Link href="/login">Already registered? Log in</Link></p></main>;
}
