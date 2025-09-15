import { pgTable, text, serial, integer, boolean, timestamp, doublePrecision } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Sessions table for user authentication
export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull(),
  // Email confirmation fields
  emailConfirmed: boolean("email_confirmed").default(false).notNull(),
  emailConfirmationToken: text("email_confirmation_token"),
  emailConfirmationExpiry: timestamp("email_confirmation_expiry"),
  // Premium subscription fields (existing)
  isPremium: boolean("is_premium").default(false),
  premiumUntil: timestamp("premium_until"),
  // Stripe integration fields
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionStatus: text("subscription_status"), // active, canceled, past_due, etc.
  subscriptionRenewsAt: timestamp("subscription_renews_at"),
  // Password reset fields
  resetToken: text("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  lastLogin: timestamp("last_login"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const carBootSales = pgTable("car_boot_sales", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  address: text("address").notNull(),
  description: text("description").notNull(),
  daysOfWeek: text("days_of_week").array().notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  carPrice: doublePrecision("car_price").notNull(),
  vanPrice: doublePrecision("van_price").notNull(),
  freeParking: boolean("free_parking").notNull(),
  parkingFee: doublePrecision("parking_fee"),
  // Additional fields as requested
  hasCatering: boolean("has_catering").default(false),
  petsAllowed: boolean("pets_allowed").default(false),
  venueType: text("venue_type").default("outdoor"), // indoor, outdoor, both
  hasToilets: boolean("has_toilets").default(false),
  // Facilities checklist fields
  hasHotFood: boolean("has_hot_food").default(false),
  hasColdDrinks: boolean("has_cold_drinks").default(false),
  hasPicnicTables: boolean("has_picnic_tables").default(false),
  hasIndoorStalls: boolean("has_indoor_stalls").default(false),
  hasDisabledAccess: boolean("has_disabled_access").default(false),
  hasRubbishBins: boolean("has_rubbish_bins").default(false),
  hasFirstAid: boolean("has_first_aid").default(false),
  hasKidsActivities: boolean("has_kids_activities").default(false),
  otherInfo: text("other_info"),
  socialLink: text("social_link"),
  // Image storage - array of URLs
  images: text("images").array(),
  isPremium: boolean("is_premium").default(false),
  // Contact info
  organiserEmail: text("organiser_email").notNull(),
  organiserPhone: text("organiser_phone").notNull(),
  // Contact display preferences
  showEmail: boolean("show_email").default(true),
  showPhone: boolean("show_phone").default(true),
  // Location and tracking data
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  lastReminder: timestamp("last_reminder"),
  isConfirmed: boolean("is_confirmed").default(false),
  confirmationSent: boolean("confirmation_sent").default(false),
  confirmationSentAt: timestamp("confirmation_sent_at"),
  confirmationDue: timestamp("confirmation_due"),
  isFeatured: boolean("is_featured").default(false),
  viewCount: integer("view_count").default(0),
  // What3Words location
  what3words: text("what3words"),
  // Event announcement for organisers
  eventAnnouncement: text("event_announcement"),
  userId: integer("user_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Zod validation schemas
// Session schema
export const insertSessionSchema = createInsertSchema(sessions).omit({
  id: true,
  createdAt: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  // Email confirmation fields - auto-generated
  emailConfirmed: true,
  emailConfirmationToken: true,
  emailConfirmationExpiry: true,
  // Premium subscription fields - auto-generated
  isPremium: true,
  premiumUntil: true,
  // Stripe integration fields - auto-generated
  stripeCustomerId: true,
  stripeSubscriptionId: true,
  subscriptionStatus: true,
  subscriptionRenewsAt: true,
  // Password reset fields - auto-generated
  resetToken: true,
  resetTokenExpiry: true,
  lastLogin: true,
  createdAt: true,
});

export const insertCarBootSaleSchema = createInsertSchema(carBootSales).omit({
  id: true,
  latitude: true,
  longitude: true,
  lastReminder: true,
  isConfirmed: true,
  confirmationSent: true,
  confirmationSentAt: true,
  confirmationDue: true,
  isFeatured: true,
  viewCount: true,
  // Security: Prevent clients from setting premium status
  isPremium: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  // Description field validation for free tier
  description: z.string()
    .min(1, "Description is required")
    .refine((val) => {
      const wordCount = val.trim().split(/\s+/).filter(word => word.length > 0).length;
      return wordCount <= 100;
    }, {
      message: "Description must be 100 words or less for free accounts"
    }),
  // Days of week validation - require at least one day
  daysOfWeek: z.array(z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']))
    .min(1, "Please select at least one day of the week")
    .max(7, "Maximum 7 days per week"),
  // Make the additional fields optional with defaults
  hasCatering: z.boolean().default(false).optional(),
  petsAllowed: z.boolean().default(false).optional(),
  venueType: z.enum(['indoor', 'outdoor', 'both']).default('outdoor').optional(),
  hasToilets: z.boolean().default(false).optional(),
  // Facilities checklist validation
  hasHotFood: z.boolean().default(false).optional(),
  hasColdDrinks: z.boolean().default(false).optional(),
  hasPicnicTables: z.boolean().default(false).optional(),
  hasIndoorStalls: z.boolean().default(false).optional(),
  hasDisabledAccess: z.boolean().default(false).optional(),
  hasRubbishBins: z.boolean().default(false).optional(),
  hasFirstAid: z.boolean().default(false).optional(),
  hasKidsActivities: z.boolean().default(false).optional(),
  otherInfo: z.string().optional(),
  socialLink: z.string().optional(),
  images: z.array(z.string())
    .max(1, "Free tier is limited to 1 image per listing")
    .default([]).optional(),
  showEmail: z.boolean().default(true).optional(),
  showPhone: z.boolean().default(true).optional(),
  what3words: z.string()
    .transform(s => s.trim() || undefined)
    .refine(s => !s || /^\/\/\/[a-zA-Z]+\.[a-zA-Z]+\.[a-zA-Z]+$/i.test(s), {
      message: "Must be a valid What3Words format (e.g. ///apple.table.sofa)"
    })
    .optional(),
  eventAnnouncement: z.string()
    .max(1000, "Event announcement must be less than 1000 characters")
    .optional(),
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
