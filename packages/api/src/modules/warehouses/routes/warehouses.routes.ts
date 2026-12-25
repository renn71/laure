import type { FastifyPluginAsync } from "fastify";
import * as c from "../controllers/warehouses.controller.js";

export const warehousesRoutes: FastifyPluginAsync = async (fastify) => {
  // Configuración y contexto (rutas estáticas antes de /warehouses/:id)
  fastify.get("/inventory-settings", c.getSettingsHandler);
  fastify.patch("/inventory-settings", c.updateSettingsHandler);
  fastify.get("/warehouses/context", c.contextHandler);

  fastify.get("/warehouses/movements", c.listMovementsHandler);
  fastify.get("/warehouses/movements/export", c.exportMovementsHandler);
  fastify.post("/warehouses/movements/:id/void", c.voidMovementHandler);
  fastify.get("/warehouses/valuation", c.valuationHandler);

  fastify.get("/warehouses/orders", c.listOrdersHandler);
  fastify.post("/warehouses/orders/:id/receive", c.receiveOrderHandler);

  fastify.get("/warehouses/transfers", c.listTransfersHandler);
  fastify.post("/warehouses/transfers", c.createTransferHandler);
  fastify.post("/warehouses/transfers/:id/receive", c.receiveTransferHandler);
  fastify.post("/warehouses/transfers/:id/cancel", c.cancelTransferHandler);

  fastify.get("/warehouses/counts", c.listCountsHandler);
  fastify.post("/warehouses/counts", c.createCountHandler);
  fastify.get("/warehouses/counts/:id", c.getCountHandler);
  fastify.patch("/warehouses/counts/:id", c.updateCountHandler);
  fastify.post("/warehouses/counts/:id/apply", c.applyCountHandler);
  fastify.post("/warehouses/counts/:id/cancel", c.cancelCountHandler);

  fastify.get("/warehouses", c.listWarehousesHandler);
  fastify.post("/warehouses", c.createWarehouseHandler);
  fastify.get("/warehouses/:id", c.getWarehouseHandler);
  fastify.patch("/warehouses/:id", c.updateWarehouseHandler);
  fastify.delete("/warehouses/:id", c.deleteWarehouseHandler);
  fastify.post("/warehouses/:id/default", c.setDefaultWarehouseHandler);
  fastify.patch("/warehouses/:id/stock/:itemId", c.updateWarehouseStockHandler);
};
