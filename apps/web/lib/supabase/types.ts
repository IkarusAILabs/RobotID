import type { createServerClient } from "@supabase/ssr";
import type { Database } from "../../../../packages/content-schema/src/database.types";

/**
 * Generated database types live in packages/content-schema (`gen:types`). They are imported
 * type-only through a relative path, so the web app needs no new workspace dependency (and
 * no lockfile change). If @platform/content-schema becomes a dependency of the web app,
 * switch this to `@platform/content-schema/database.types`.
 */
export type { Database };

/** The cookie-aware client type used by Server Components, Server Actions and proxy.ts. */
export type AppSupabaseClient = ReturnType<typeof createServerClient<Database>>;
