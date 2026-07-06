import { pgTable, text, serial, timestamp, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/** A size variant a restaurant offers (e.g. Single/Double/Triple), scoped to that restaurant. */
export const productSizesTable = pgTable("product_sizes", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull(),
  name: text("name").notNull(),
  /** Multiplier applied to the base product price, e.g. 1.0, 1.8, 2.5 */
  priceMultiplier: real("price_multiplier").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

/** An add-on/topping a restaurant offers (e.g. Bacon, Avocado), scoped to that restaurant. */
export const productSupplementsTable = pgTable("product_supplements", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull(),
  name: text("name").notNull(),
  /** Flat extra price added to the product/size price. */
  price: real("price").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertProductSizeSchema = createInsertSchema(productSizesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProductSize = z.infer<typeof insertProductSizeSchema>;
export type ProductSize = typeof productSizesTable.$inferSelect;

export const insertProductSupplementSchema = createInsertSchema(productSupplementsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProductSupplement = z.infer<typeof insertProductSupplementSchema>;
export type ProductSupplement = typeof productSupplementsTable.$inferSelect;
