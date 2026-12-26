import { forgot } from "@backend/actions/dashboard";
export default async function Page({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return <main className="auth"><h1>Reset password</h1>
    {sent ? <p>If that account exists, a reset link is on its way. Open it in this browser.</p> :
    <form action={forgot}><label>Email<input name="email" type="email" required /></label><button>Send reset link</button></form>}</main>;
}
