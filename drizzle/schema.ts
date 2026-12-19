import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const marketDealTemplates = mysqlTable("market_deal_templates", {
  id: varchar("id", { length: 80 }).primaryKey(),
  dealName: varchar("dealName", { length: 120 }).notNull(),
  price: int("price").notNull(),
  days: int("days").notNull(),
  protocol: mysqlEnum("protocol", ["VLESS", "TROJAN", "JSON"]).notNull(),
  config: text("config").notNull(),
  enabled: int("enabled").notNull().default(1),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const onlineOrders = mysqlTable("online_orders", {
  id: varchar("id", { length: 80 }).primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  code: varchar("code", { length: 160 }).notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["Airtime", "1Voucher", "OTT Voucher"]).notNull(),
  recipientNumber: varchar("recipientNumber", { length: 32 }).notNull(),
  deviceId: varchar("deviceId", { length: 80 }).notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
  dealName: varchar("dealName", { length: 120 }).notNull(),
  price: int("price").notNull(),
  days: int("days").notNull(),
  status: mysqlEnum("status", ["PENDING", "VERIFIED", "REJECTED"]).notNull().default("PENDING"),
  fulfillmentStatus: mysqlEnum("fulfillmentStatus", ["WAITING_VERIFICATION", "FULFILLED", "FAILED"]).notNull().default("WAITING_VERIFICATION"),
  verifiedAt: timestamp("verifiedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const autoTrials = mysqlTable("auto_trials", {
  id: varchar("id", { length: 80 }).primaryKey(),
  orderId: varchar("orderId", { length: 80 }).notNull(),
  deviceId: varchar("deviceId", { length: 80 }).notNull(),
  trial: text("trial").notNull(),
  code: text("code").notNull(),
  status: mysqlEnum("status", ["ACTIVE", "SUSPENDED", "STOPPED"]).notNull().default("ACTIVE"),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const marketSettings = mysqlTable("market_settings", {
  id: int("id").primaryKey(),
  autoApproveFormatValid: int("autoApproveFormatValid").notNull().default(0),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
