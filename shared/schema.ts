import { pgTable, text, serial, integer, boolean, timestamp, doublePrecision } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const carBootSales = pgTable("car_boot_sales", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  address: text("address").notNull(),
  dayOfWeek: text("day_of_week").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  carPrice: doublePrecision("car_price").notNull(),
  vanPrice: doublePrecision("van_price").notNull(),
  freeParking: boolean("free_parking").notNull(),
  parkingFee: doublePrecision("parking_fee"),
  organiserEmail: text("organiser_email").notNull(),
  organiserPhone: text("organiser_phone").notNull(),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  lastReminder: timestamp("last_reminder"),
  userId: integer("user_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Zod validation schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertCarBootSaleSchema = createInsertSchema(carBootSales).omit({
  id: true,
  latitude: true,
  longitude: true,
  lastReminder: true,
  userId: true,
  createdAt: true,
});

// Custom type for search parameters
export const searchParamsSchema = z.object({
  location: z.string(),
  radius: z.number().min(5).max(50).default(10),
  dayOfWeek: z.string().optional(),
  date: z.string().optional(),
});

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertCarBootSale = z.infer<typeof insertCarBootSaleSchema>;
export type CarBootSale = typeof carBootSales.$inferSelect;
export type SearchParams = z.infer<typeof searchParamsSchema>;
