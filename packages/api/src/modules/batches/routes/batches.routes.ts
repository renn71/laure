import type { FastifyPluginAsync } from "fastify";
import {
  listBatchesHandler,
  createBatchHandler,
  createWeaningHandler,
  getBatchHandler,
  patchBatchHandler,
  transferBatchHandler,
  splitBatchHandler,
  closeBatchHandler,
  addBatchWeightHandler,
  recordBatchEventHandler,
  listBatchWeightsHandler,
  deleteBatchWeightHandler,
  getBatchActivityLogHandler,
  getBatchPerformanceHandler,
  listPendingWeaningsHandler,
} from "../controllers/batches.controller.js";

export const batchesRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/",                   listBatchesHandler);
  fastify.post("/",                  createBatchHandler);
  fastify.post("/weaning",           createWeaningHandler);
  fastify.get("/pending-weanings",   listPendingWeaningsHandler);
  fastify.get("/:id",        getBatchHandler);
  fastify.patch("/:id",      patchBatchHandler);
  fastify.post("/:id/transfer", transferBatchHandler);
  fastify.post("/:id/split",    splitBatchHandler);
  fastify.post("/:id/close",    closeBatchHandler);
  fastify.get("/:id/weights",    listBatchWeightsHandler);
  fastify.post("/:id/weights",   addBatchWeightHandler);
  fastify.post("/:id/events",    recordBatchEventHandler);
  fastify.delete("/:id/weights/:wid", deleteBatchWeightHandler);
  fastify.get("/:id/activity",   getBatchActivityLogHandler);
  fastify.get("/:id/performance", getBatchPerformanceHandler);
};
