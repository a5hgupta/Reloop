import Link from "next/link";
import { login } from "@backend/actions/dashboard";
const messages: Record<string, string> = {
  bad: "Email or password is incorrect.", reset: "Password changed. Log in with the new one.",
  link: "That reset link is invalid or expired. Request a new one." };
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  return <main className="auth"><h1>Log in to Reloop</h1>
    {m && <p role="alert">{messages[m]}</p>}
    <form action={login}>
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
      <button>Log in</button>
    </form>
    <p><Link href="/forgot-password">Forgot password?</Link></p><p><Link href="/register">Register your restaurant</Link></p></main>;
}
