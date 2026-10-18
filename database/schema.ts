import { pgTable, bigserial, varchar, date, index } from "drizzle-orm/pg-core";

export const birthRecords = pgTable("birth_records", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  brn: varchar("brn", { length: 17 }).notNull().unique(),
  dob: date("dob", { mode: "string" }).notNull(),
  nameBn: varchar("name_bn", { length: 300 }).notNull().default(""),
  nameEn: varchar("name_en", { length: 300 }).notNull().default(""),
  gender: varchar("gender", { length: 20 }).notNull().default(""),
}, (t) => ({
  dobIdx: index("birth_records_dob_idx").on(t.dob),
  bnIdx: index("birth_records_name_bn_idx").on(t.nameBn),
  enIdx: index("birth_records_name_en_idx").on(t.nameEn),
  genderIdx: index("birth_records_gender_idx").on(t.gender),
}));

import { pgTable as table, serial, text, boolean, timestamp, integer } from "drizzle-orm/pg-core";
export const appUsers = table("app_users", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 80 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 20 }).notNull().default("user"),
  approved: boolean("approved").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});
export const appSessions = table("app_sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => appUsers.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
