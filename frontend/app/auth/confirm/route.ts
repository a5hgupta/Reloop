import { NextResponse, type NextRequest } from "next/server";
import { db } from "@backend/lib/supabase";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const code = q.get("code");
  const ok = code && !(await (await db()).auth.exchangeCodeForSession(code)).error;
  const next = q.get("next") === "/app" ? "/app" : "/reset-password";
  return NextResponse.redirect(new URL(ok ? next : "/login?m=link", process.env.APP_URL));
}
