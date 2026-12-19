import { z } from "zod";

/*
 * Parser for public.studio_reverification_queue() (STU-13 first cut): published claims that
 * are overdue for re-verification or fall due soon, earliest first.
 */

const itemSchema = z.object({
  claim_id: z.string(),
  entity_id: z.string(),
  canonical_name: z.string(),
  entity_status: z.string(),
  property: z.string(),
  value_raw_text: z.string(),
  unit: z.string().nullish(),
  last_verified_at: z.string().nullish(),
  reverify_due_at: z.string(),
  overdue: z.boolean(),
});

const queueSchema = z.object({
  within_days: z.number(),
  overdue: z.number(),
  due_soon: z.number(),
  items: z.array(z.unknown()),
});

export interface ReverificationItem {
  claimId: string;
  entityId: string;
  entityName: string;
  entityStatus: string;
  property: string;
  value: string;
  unit: string | null;
  lastVerified: string | null;
  due: string;
  overdue: boolean;
}

export interface ReverificationQueue {
  withinDays: number;
  overdue: number;
  dueSoon: number;
  items: ReverificationItem[];
}

const day = (iso: string | null | undefined): string | null =>
  iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null;

/** Null when the RPC returned something unexpected; malformed rows are dropped. */
export function parseReverificationQueue(raw: unknown): ReverificationQueue | null {
  const q = queueSchema.safeParse(raw);
  if (!q.success) return null;
  const items = q.data.items.flatMap((r): ReverificationItem[] => {
    const i = itemSchema.safeParse(r);
    const due = i.success ? day(i.data.reverify_due_at) : null;
    if (!i.success || !due) return [];
    return [
      {
        claimId: i.data.claim_id,
        entityId: i.data.entity_id,
        entityName: i.data.canonical_name,
        entityStatus: i.data.entity_status,
        property: i.data.property,
        value: i.data.value_raw_text,
        unit: i.data.unit ?? null,
        lastVerified: day(i.data.last_verified_at),
        due,
        overdue: i.data.overdue,
      },
    ];
  });
  return {
    withinDays: q.data.within_days,
    overdue: q.data.overdue,
    dueSoon: q.data.due_soon,
    items,
  };
}
