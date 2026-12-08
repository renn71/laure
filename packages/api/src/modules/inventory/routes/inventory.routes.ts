import type { FastifyPluginAsync } from "fastify";
import {
  listItemsHandler,
  createItemHandler,
  updateItemHandler,
  deleteItemHandler,
  listMovementsHandler,
  addMovementHandler,
  listFarmTreatmentsHandler,
  reorderHandler,
} from "../controllers/inventory.controller.js";

export const inventoryRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/treatments", listFarmTreatmentsHandler);
  fastify.get("/inventory", listItemsHandler);
  fastify.get("/inventory/reorder", reorderHandler);
  fastify.post("/inventory", createItemHandler);
  fastify.patch("/inventory/:id", updateItemHandler);
  fastify.delete("/inventory/:id", deleteItemHandler);
  fastify.get("/inventory/:id/movements", listMovementsHandler);
  fastify.post("/inventory/:id/movements", addMovementHandler);
};
