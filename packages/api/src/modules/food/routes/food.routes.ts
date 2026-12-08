import type { FastifyInstance } from "fastify";
import {
  listBagsHandler,
  getBagHandler,
  updateBagHandler,
  addConsumptionHandler,
  listConsumptionsHandler,
  getStockProjectionHandler,
  getRationHandler,
} from "../controllers/food.controller.js";

export async function foodRoutes(fastify: FastifyInstance) {
  fastify.get("/:farmId/food/bags", listBagsHandler);
  fastify.get("/:farmId/food/bags/:bagId", getBagHandler);
  fastify.patch("/:farmId/food/bags/:bagId", updateBagHandler);
  fastify.post("/:farmId/food/bags/:bagId/consumptions", addConsumptionHandler);
  fastify.get("/:farmId/food/consumptions", listConsumptionsHandler);
  fastify.get("/:farmId/food/projection", getStockProjectionHandler);
  fastify.get("/:farmId/food/ration", getRationHandler);
}
