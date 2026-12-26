import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

// cache(): layout and page share one client and one lookup per request
export const db = cache(async () => {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(c => store.set(c.name, c.value, c.options)); } catch { /* read-only in pages; proxy refreshes */ }
      },
    },
  });
});
export const isSuperAdmin = cache(async () => !!(await (await db()).rpc("is_super_admin")).data);
