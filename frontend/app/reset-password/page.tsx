import { reset } from "@backend/actions/dashboard";
export default async function Page({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  return <main className="auth"><h1>Choose a new password</h1>
    {m && <p role="alert">{m === "short" ? "Use at least 10 characters." : "Could not change the password. Request a new link."}</p>}
    <form action={reset}><label>New password<input name="password" type="password" minLength={10} required /></label><button>Save password</button></form></main>;
}
