import {
  pgTable,
  varchar,
  json,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

// Session table for connect-pg-simple. Uses connect-pg-simple's standard
// "session" table layout so the library can read/write sessions directly.
export const sessionsTable = pgTable(
  "session",
  {
    sid: varchar("sid").primaryKey(),
    sess: json("sess").notNull(),
    expire: timestamp("expire", { precision: 6 }).notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);
