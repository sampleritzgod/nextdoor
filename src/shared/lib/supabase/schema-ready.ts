import type { SupabaseClient } from "@supabase/supabase-js";

let schemaReady: boolean | null = null;
let schemaCheckPromise: Promise<boolean> | null = null;

/**
 * Returns true once `public.profiles` exists in the linked Supabase project.
 * Caches the result so the app does not spam 404 requests before migrations are applied.
 */
export async function isDatabaseSchemaReady(supabase: SupabaseClient): Promise<boolean> {
  // Never sticky-cache false — migrations may have been applied since last check.
  if (schemaReady === true) return true;
  if (schemaCheckPromise) return schemaCheckPromise;

  schemaCheckPromise = (async () => {
    const { error } = await supabase.from("profiles").select("id").limit(1);

    if (!error) {
      schemaReady = true;
      return true;
    }

    const message = error.message ?? "";
    const missing =
      error.code === "PGRST205" ||
      /could not find the table|schema cache|does not exist/i.test(message);

    if (missing) {
      schemaReady = null; // re-check next time
      if (typeof window !== "undefined" && process.env.NODE_ENV === "development") {
        console.warn(
          "[HomeCircle] Database schema appears missing. If you already ran CLEAN-INSTALL.sql, hard-refresh (Cmd+Shift+R).",
        );
      }
      return false;
    }

    schemaReady = true;
    return true;
  })();

  try {
    return await schemaCheckPromise;
  } finally {
    schemaCheckPromise = null;
  }
}

/** Call after migrations so the client retries table lookups. */
export function resetDatabaseSchemaCache() {
  schemaReady = null;
  schemaCheckPromise = null;
}
