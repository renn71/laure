import type { FastifyPluginAsync } from "fastify";
import {
  listCustomersHandler,
  getCustomerHandler,
  createCustomerHandler,
  updateCustomerHandler,
  deleteCustomerHandler,
  listSalesOrdersHandler,
  getSalesOrderHandler,
  createSalesOrderHandler,
  updateSalesOrderHandler,
  costReferenceHandler,
  costReferencePreviewHandler,
  confirmSalesOrderHandler,
  cancelSalesOrderHandler,
  dispatchHandler,
  gmaPrefillHandler,
  listExecutionsHandler,
  getExecutionHandler,
  createSettlementHandler,
  confirmSettlementHandler,
  recordPaymentHandler,
  voidExecutionHandler,
  listReceivablesHandler,
  batchEconomicsHandler,
  batchMarginReportHandler,
} from "../controllers/sales.controller.js";
import { createQuickSale, listQuickSales, quickSaleSchema, voidQuickSale, voidQuickSaleSchema } from "../services/quick-sale.service.js";

export const salesRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/customers", listCustomersHandler);
  fastify.post("/customers", createCustomerHandler);
  fastify.get("/customers/:id", getCustomerHandler);
  fastify.patch("/customers/:id", updateCustomerHandler);
  fastify.delete("/customers/:id", deleteCustomerHandler);

  fastify.get("/sales-orders", listSalesOrdersHandler);
  fastify.post("/sales-orders", createSalesOrderHandler);
  fastify.get("/sales-orders/cost-reference", costReferencePreviewHandler);
  fastify.get("/sales-orders/:id", getSalesOrderHandler);
  fastify.patch("/sales-orders/:id", updateSalesOrderHandler);
  fastify.get("/sales-orders/:id/cost-reference", costReferenceHandler);
  fastify.post("/sales-orders/:id/confirm", confirmSalesOrderHandler);
  fastify.post("/sales-orders/:id/cancel", cancelSalesOrderHandler);
  fastify.post("/sales-orders/:id/dispatch", dispatchHandler);
  fastify.get("/sales-orders/:id/gma-prefill", gmaPrefillHandler);

  fastify.get("/sale-executions", listExecutionsHandler);
  fastify.get("/sale-executions/:executionId", getExecutionHandler);
  fastify.post("/sale-executions/:executionId/settlement", createSettlementHandler);
  fastify.post("/sale-executions/:executionId/settlement/confirm", confirmSettlementHandler);
  fastify.post("/sale-executions/:executionId/payments", recordPaymentHandler);
  fastify.post("/sale-executions/:executionId/void", voidExecutionHandler);

  // Venta simple (permisos y su interruptor los aplica el hook global).
  fastify.get("/sales/quick", async (req) => listQuickSales((req.params as { farmId: string }).farmId));
  fastify.post("/sales/quick", async (req, reply) => {
    const { farmId } = req.params as { farmId: string };
    return reply.code(201).send(await createQuickSale(farmId, quickSaleSchema.parse(req.body), req.claims?.sub));
  });
  fastify.post("/sales/quick/:executionId/void", async (req, reply) => {
    const { farmId, executionId } = req.params as { farmId: string; executionId: string };
    const row = await voidQuickSale(farmId, executionId, voidQuickSaleSchema.parse(req.body).reason, req.claims?.sub);
    return row ?? reply.code(404).send({ error: "Venta no encontrada" });
  });

  fastify.get("/sales/receivables", listReceivablesHandler);
  fastify.get("/batches/:batchId/economics", batchEconomicsHandler);
  fastify.get("/reports/batch-margin", batchMarginReportHandler);
};
