import { int, json, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import type { FamilyTreeDocument } from "../shared/types/family";

/** Core user table backing the Manus OAuth flow. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  teamRole: varchar("teamRole", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

/** One canonical tree document with independently persisted working and public snapshots. */
export const familyTreeState = mysqlTable("family_tree_state", {
  treeId: varchar("treeId", { length: 64 }).primaryKey(),
  draftData: json("draftData").$type<FamilyTreeDocument>().notNull(),
  publishedData: json("publishedData").$type<FamilyTreeDocument>().notNull(),
  draftVersion: int("draftVersion").default(1).notNull(),
  publishedVersion: int("publishedVersion").default(1).notNull(),
  updatedBy: varchar("updatedBy", { length: 64 }).notNull(),
  publishedAt: timestamp("publishedAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type FamilyTreeState = typeof familyTreeState.$inferSelect;
