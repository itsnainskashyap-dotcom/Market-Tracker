import { db, sellOrdersTable } from "@workspace/db";
import { sql } from "drizzle-orm";

export async function generateOrderNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `USDTM-${year}-`;
  // Count existing orders with this prefix and increment
  const result = await db.execute(
    sql`SELECT COUNT(*)::int AS c FROM ${sellOrdersTable} WHERE ${sellOrdersTable.orderNumber} LIKE ${prefix + "%"}`,
  );
  const row = (result.rows[0] as { c: number }) ?? { c: 0 };
  const seq = row.c + 1;
  return `${prefix}${seq.toString().padStart(6, "0")}`;
}
