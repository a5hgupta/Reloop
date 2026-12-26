// Usage: node --env-file=.env.local backend/scripts/create-super-admin.mjs you@example.com
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
const email = process.argv[2];
if (!email) throw new Error("Pass your email address");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const password = randomBytes(15).toString("base64url");
const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (error) throw error;
const res = await db.from("platform_admins").insert({ user_id: data.user.id });
if (res.error) throw res.error;
console.log(`Super admin created\nEmail: ${email}\nPassword: ${password}\nSave it now. It is not stored anywhere.`);
