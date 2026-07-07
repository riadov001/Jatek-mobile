import { Router, type IRouter } from "express";
import { db, productSizesTable, productSupplementsTable, restaurantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireRole, type AuthedRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router: IRouter = Router();

async function getRestaurantOwnerId(restaurantId: number): Promise<number | null> {
  const [row] = await db
    .select({ ownerId: restaurantsTable.ownerId })
    .from(restaurantsTable)
    .where(eq(restaurantsTable.id, restaurantId))
    .limit(1);
  return row?.ownerId ?? null;
}

async function assertOwnsRestaurant(req: AuthedRequest, restaurantId: number): Promise<string | null> {
  if (req.userRole === "admin") return null;
  const ownerId = await getRestaurantOwnerId(restaurantId);
  if (ownerId == null) return "Restaurant not found";
  if (ownerId !== req.userId) return "Forbidden: you do not own this restaurant";
  return null;
}

// ---------- Sizes ----------

router.get("/restaurants/:restaurantId/sizes", async (req, res): Promise<void> => {
  const restaurantId = Number(req.params.restaurantId);
  if (!Number.isFinite(restaurantId)) {
    res.status(400).json({ error: "Invalid restaurantId" });
    return;
  }
  const rows = await db.select().from(productSizesTable).where(eq(productSizesTable.restaurantId, restaurantId));
  res.json(rows);
});

router.post("/restaurants/:restaurantId/sizes", requireRole("admin", "restaurant_owner"), async (req: AuthedRequest, res): Promise<void> => {
  const restaurantId = Number(req.params.restaurantId);
  if (!Number.isFinite(restaurantId)) {
    res.status(400).json({ error: "Invalid restaurantId" });
    return;
  }
  const err = await assertOwnsRestaurant(req, restaurantId);
  if (err) {
    res.status(err === "Restaurant not found" ? 404 : 403).json({ error: err });
    return;
  }
  const { name, priceMultiplier, sortOrder } = req.body || {};
  if (typeof name !== "string" || !name.trim() || typeof priceMultiplier !== "number") {
    res.status(400).json({ error: "name and priceMultiplier are required" });
    return;
  }
  let row: typeof productSizesTable.$inferSelect;
  try {
    [row] = await db.insert(productSizesTable).values({
      restaurantId,
      name: name.trim(),
      priceMultiplier,
      sortOrder: typeof sortOrder === "number" ? sortOrder : 0,
    }).returning();
  } catch (err) {
    logger.error({ err, restaurantId, operation: "insert-size" }, "Failed to insert product size");
    throw err;
  }
  res.status(201).json(row);
});

router.patch("/sizes/:id", requireRole("admin", "restaurant_owner"), async (req: AuthedRequest, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [existing] = await db.select().from(productSizesTable).where(eq(productSizesTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "Size not found" });
    return;
  }
  const err = await assertOwnsRestaurant(req, existing.restaurantId);
  if (err) {
    res.status(403).json({ error: err });
    return;
  }
  const { name, priceMultiplier, sortOrder } = req.body || {};
  const updates: Partial<typeof existing> = {};
  if (typeof name === "string" && name.trim()) updates.name = name.trim();
  if (typeof priceMultiplier === "number") updates.priceMultiplier = priceMultiplier;
  if (typeof sortOrder === "number") updates.sortOrder = sortOrder;

  let row: typeof productSizesTable.$inferSelect;
  try {
    [row] = await db.update(productSizesTable).set(updates).where(eq(productSizesTable.id, id)).returning();
  } catch (err) {
    logger.error({ err, sizeId: id, operation: "update-size" }, "Failed to update product size");
    throw err;
  }
  res.json(row);
});

router.delete("/sizes/:id", requireRole("admin", "restaurant_owner"), async (req: AuthedRequest, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [existing] = await db.select().from(productSizesTable).where(eq(productSizesTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "Size not found" });
    return;
  }
  const err = await assertOwnsRestaurant(req, existing.restaurantId);
  if (err) {
    res.status(403).json({ error: err });
    return;
  }
  try {
    await db.delete(productSizesTable).where(eq(productSizesTable.id, id));
  } catch (err) {
    logger.error({ err, sizeId: id, operation: "delete-size" }, "Failed to delete product size");
    throw err;
  }
  res.sendStatus(204);
});

// ---------- Supplements ----------

router.get("/restaurants/:restaurantId/supplements", async (req, res): Promise<void> => {
  const restaurantId = Number(req.params.restaurantId);
  if (!Number.isFinite(restaurantId)) {
    res.status(400).json({ error: "Invalid restaurantId" });
    return;
  }
  const rows = await db.select().from(productSupplementsTable).where(eq(productSupplementsTable.restaurantId, restaurantId));
  res.json(rows);
});

router.post("/restaurants/:restaurantId/supplements", requireRole("admin", "restaurant_owner"), async (req: AuthedRequest, res): Promise<void> => {
  const restaurantId = Number(req.params.restaurantId);
  if (!Number.isFinite(restaurantId)) {
    res.status(400).json({ error: "Invalid restaurantId" });
    return;
  }
  const err = await assertOwnsRestaurant(req, restaurantId);
  if (err) {
    res.status(err === "Restaurant not found" ? 404 : 403).json({ error: err });
    return;
  }
  const { name, price, sortOrder } = req.body || {};
  if (typeof name !== "string" || !name.trim() || typeof price !== "number") {
    res.status(400).json({ error: "name and price are required" });
    return;
  }
  let row: typeof productSupplementsTable.$inferSelect;
  try {
    [row] = await db.insert(productSupplementsTable).values({
      restaurantId,
      name: name.trim(),
      price,
      sortOrder: typeof sortOrder === "number" ? sortOrder : 0,
    }).returning();
  } catch (err) {
    logger.error({ err, restaurantId, operation: "insert-supplement" }, "Failed to insert product supplement");
    throw err;
  }
  res.status(201).json(row);
});

router.patch("/supplements/:id", requireRole("admin", "restaurant_owner"), async (req: AuthedRequest, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [existing] = await db.select().from(productSupplementsTable).where(eq(productSupplementsTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "Supplement not found" });
    return;
  }
  const err = await assertOwnsRestaurant(req, existing.restaurantId);
  if (err) {
    res.status(403).json({ error: err });
    return;
  }
  const { name, price, sortOrder } = req.body || {};
  const updates: Partial<typeof existing> = {};
  if (typeof name === "string" && name.trim()) updates.name = name.trim();
  if (typeof price === "number") updates.price = price;
  if (typeof sortOrder === "number") updates.sortOrder = sortOrder;

  let row: typeof productSupplementsTable.$inferSelect;
  try {
    [row] = await db.update(productSupplementsTable).set(updates).where(eq(productSupplementsTable.id, id)).returning();
  } catch (err) {
    logger.error({ err, supplementId: id, operation: "update-supplement" }, "Failed to update product supplement");
    throw err;
  }
  res.json(row);
});

router.delete("/supplements/:id", requireRole("admin", "restaurant_owner"), async (req: AuthedRequest, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [existing] = await db.select().from(productSupplementsTable).where(eq(productSupplementsTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "Supplement not found" });
    return;
  }
  const err = await assertOwnsRestaurant(req, existing.restaurantId);
  if (err) {
    res.status(403).json({ error: err });
    return;
  }
  try {
    await db.delete(productSupplementsTable).where(eq(productSupplementsTable.id, id));
  } catch (err) {
    logger.error({ err, supplementId: id, operation: "delete-supplement" }, "Failed to delete product supplement");
    throw err;
  }
  res.sendStatus(204);
});

export default router;
