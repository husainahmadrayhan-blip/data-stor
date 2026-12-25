import { pgTable, bigserial, bigint, varchar, date, index, check, serial, integer, text, boolean, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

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

export const appUsers = pgTable("app_users", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 80 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 20 }).notNull().default("user"),
  approved: boolean("approved").notNull().default(false),
  accountStatus: varchar("account_status", { length: 20 }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
});
export const appSessions = pgTable("app_sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => appUsers.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const wallets = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique().references(() => appUsers.id, { onDelete: "cascade" }),
  balance: integer("balance").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  nonNegativeBalance: check("wallets_balance_non_negative", sql`${t.balance} >= 0`),
}));

export const walletTransactions = pgTable("wallet_transactions", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  walletId: integer("wallet_id").notNull().references(() => wallets.id),
  type: varchar("type", { length: 10 }).notNull(),
  amount: integer("amount").notNull(),
  balanceBefore: integer("balance_before").notNull(),
  balanceAfter: integer("balance_after").notNull(),
  reason: varchar("reason", { length: 300 }).notNull(),
  referenceId: varchar("reference_id", { length: 100 }),
  idempotencyKey: varchar("idempotency_key", { length: 100 }).unique(),
  createdByAdminId: integer("created_by_admin_id").references(() => appUsers.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  typeCheck: check("wallet_transactions_type_check", sql`${t.type} in ('CREDIT', 'DEBIT')`),
  positiveAmount: check("wallet_transactions_amount_positive", sql`${t.amount} > 0`),
  balanceBeforeNonNegative: check("wallet_transactions_balance_before_non_negative", sql`${t.balanceBefore} >= 0`),
  balanceAfterNonNegative: check("wallet_transactions_balance_after_non_negative", sql`${t.balanceAfter} >= 0`),
  walletCreatedIdx: index("wallet_transactions_wallet_created_idx").on(t.walletId, t.createdAt),
}));

export const recordUnlocks = pgTable("record_unlocks", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: integer("user_id").notNull().references(() => appUsers.id, { onDelete: "cascade" }),
  recordId: bigint("record_id", { mode: "number" }).notNull().references(() => birthRecords.id, { onDelete: "restrict" }),
  transactionId: bigint("transaction_id", { mode: "number" }).notNull().unique().references(() => walletTransactions.id),
  price: integer("price").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  oneUnlockPerUserRecord: uniqueIndex("record_unlocks_user_record_unique").on(t.userId, t.recordId),
  userCreatedIdx: index("record_unlocks_user_created_idx").on(t.userId, t.createdAt),
  positivePrice: check("record_unlocks_price_positive", sql`${t.price} > 0`),
}));

export const walletActionLimits = pgTable("wallet_action_limits", {
  action: varchar("action", { length: 30 }).notNull(),
  userId: integer("user_id").notNull().references(() => appUsers.id, { onDelete: "cascade" }),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull().defaultNow(),
  requestCount: integer("request_count").notNull().default(0),
}, (t) => ({
  actionUserUnique: uniqueIndex("wallet_action_limits_action_user_unique").on(t.action, t.userId),
  nonNegativeCount: check("wallet_action_limits_count_non_negative", sql`${t.requestCount} >= 0`),
}));

export const adminAuditLogs = pgTable("admin_audit_logs", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  adminId: integer("admin_id").notNull().references(() => appUsers.id),
  targetUserId: integer("target_user_id").notNull().references(() => appUsers.id),
  action: varchar("action", { length: 30 }).notNull(),
  oldStatus: varchar("old_status", { length: 20 }).notNull(),
  newStatus: varchar("new_status", { length: 20 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  targetCreatedIdx: index("admin_audit_logs_target_created_idx").on(t.targetUserId, t.createdAt),
}));

export const paymentRequests = pgTable("payment_requests", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: integer("user_id").notNull().references(() => appUsers.id, { onDelete: "cascade" }),
  paymentNumber: varchar("payment_number", { length: 20 }).notNull().default("01747697869"),
  senderNumber: varchar("sender_number", { length: 20 }).notNull(),
  trxId: varchar("trx_id", { length: 100 }).notNull().unique(),
  amount: integer("amount").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  adminNote: varchar("admin_note", { length: 300 }),
  reviewedByAdminId: integer("reviewed_by_admin_id").references(() => appUsers.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  amountCheck: check("payment_requests_amount_check", sql`${t.amount} > 0 and ${t.amount} <= 100000`),
  statusCheck: check("payment_requests_status_check", sql`${t.status} in ('pending', 'verified', 'rejected')`),
  userCreatedIdx: index("payment_requests_user_created_idx").on(t.userId, t.createdAt),
  statusCreatedIdx: index("payment_requests_status_created_idx").on(t.status, t.createdAt),
}));

// Independent SaaS service catalog; existing BRN search and wallet tables remain unchanged.
export const saasServices = pgTable("saas_services", {
  id: serial("id").primaryKey(),
  serviceKey: varchar("service_key", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description").notNull().default(""),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const saasPackages = pgTable("saas_packages", {
  id: serial("id").primaryKey(),
  serviceId: integer("service_id").notNull().references(() => saasServices.id, { onDelete: "restrict" }),
  name: varchar("name", { length: 100 }).notNull(),
  price: integer("price").notNull(),
  durationDays: integer("duration_days").notNull(),
  quotaLimit: integer("quota_limit").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  pricePositive: check("saas_packages_price_positive", sql`${t.price} > 0`),
  durationPositive: check("saas_packages_duration_positive", sql`${t.durationDays} > 0`),
  quotaPositive: check("saas_packages_quota_positive", sql`${t.quotaLimit} > 0`),
  serviceNameUnique: uniqueIndex("saas_packages_service_name_unique").on(t.serviceId, t.name),
}));

export const saasSubscriptions = pgTable("saas_subscriptions", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: integer("user_id").notNull().references(() => appUsers.id, { onDelete: "cascade" }),
  serviceId: integer("service_id").notNull().references(() => saasServices.id, { onDelete: "restrict" }),
  packageId: integer("package_id").notNull().references(() => saasPackages.id, { onDelete: "restrict" }),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  quotaLimit: integer("quota_limit").notNull(),
  usageCount: integer("usage_count").notNull().default(0),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  approvedByAdminId: integer("approved_by_admin_id").references(() => appUsers.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  statusCheck: check("saas_subscriptions_status_check", sql`${t.status} in ('pending', 'active', 'expired', 'rejected', 'cancelled')`),
  quotaCheck: check("saas_subscriptions_quota_check", sql`${t.quotaLimit} > 0 and ${t.usageCount} >= 0 and ${t.usageCount} <= ${t.quotaLimit}`),
  userServiceIdx: index("saas_subscriptions_user_service_idx").on(t.userId, t.serviceId, t.createdAt),
}));

export const saasPaymentRequests = pgTable("saas_payment_requests", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: integer("user_id").notNull().references(() => appUsers.id, { onDelete: "cascade" }),
  serviceId: integer("service_id").notNull().references(() => saasServices.id, { onDelete: "restrict" }),
  packageId: integer("package_id").notNull().references(() => saasPackages.id, { onDelete: "restrict" }),
  subscriptionId: bigint("subscription_id", { mode: "number" }).notNull().references(() => saasSubscriptions.id, { onDelete: "restrict" }),
  senderNumber: varchar("sender_number", { length: 20 }).notNull(),
  trxId: varchar("trx_id", { length: 100 }).notNull().unique(),
  amount: integer("amount").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  adminNote: varchar("admin_note", { length: 300 }),
  reviewedByAdminId: integer("reviewed_by_admin_id").references(() => appUsers.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  amountPositive: check("saas_payment_requests_amount_positive", sql`${t.amount} > 0`),
  statusCheck: check("saas_payment_requests_status_check", sql`${t.status} in ('pending', 'verified', 'rejected')`),
  userCreatedIdx: index("saas_payment_requests_user_created_idx").on(t.userId, t.createdAt),
  statusCreatedIdx: index("saas_payment_requests_status_created_idx").on(t.status, t.createdAt),
}));

export const saasUsageEvents = pgTable("saas_usage_events", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  userId: integer("user_id").notNull().references(() => appUsers.id, { onDelete: "cascade" }),
  serviceId: integer("service_id").notNull().references(() => saasServices.id, { onDelete: "restrict" }),
  subscriptionId: bigint("subscription_id", { mode: "number" }).notNull().references(() => saasSubscriptions.id, { onDelete: "restrict" }),
  units: integer("units").notNull().default(1),
  requestKey: varchar("request_key", { length: 100 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  unitsPositive: check("saas_usage_events_units_positive", sql`${t.units} > 0`),
  userServiceCreatedIdx: index("saas_usage_events_user_service_created_idx").on(t.userId, t.serviceId, t.createdAt),
}));
