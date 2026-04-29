import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

// Race-safe order number generator backed by a Postgres SEQUENCE
// (`order_number_seq`, created via migration / startup setup). nextval()
// is atomic and never returns the same value twice, so concurrent order
// creates can never collide on order_number — unlike the previous
// COUNT(*) + 1 approach which was inherently racy and could produce
// duplicates under load.
export async function generateOrderNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const result = await db.execute(
    sql`SELECT nextval('order_number_seq')::bigint AS seq`,
  );
  const row = result.rows[0] as { seq: number | string } | undefined;
  const seqNum = Number(row?.seq ?? 0);
  return `USDTM-${year}-${seqNum.toString().padStart(6, "0")}`;
}
