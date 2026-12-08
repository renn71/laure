import type { FastifyPluginAsync } from "fastify";
import {
  listSuppliersHandler,
  getSupplierHandler,
  createSupplierHandler,
  updateSupplierHandler,
  deleteSupplierHandler,
  listPurchasesHandler,
  getPurchaseHandler,
  createPurchaseHandler,
  updatePurchaseHandler,
  cancelPurchaseHandler, receivePurchaseHandler,
  purchasePaymentHandler,
  payablesHandler,
  listExpensesHandler,
  getExpenseHandler,
  createExpenseHandler,
  updateExpenseHandler,
  payExpenseHandler,
  deleteExpenseHandler,
  listCashAccountsHandler,
  getCashAccountHandler,
  createCashAccountHandler,
  updateCashAccountHandler,
  deleteCashAccountHandler,
  cashMovementsHandler,
  cashAdjustmentHandler,
  cashTransferHandler,
  overviewHandler,
  pnlHandler,
  cashFlowHandler,
  receivablesAgingHandler,
  customerStatementHandler,
  customerCreditHandler,
  exportCsvHandler,
  purchaseBookHandler,
  salesBookHandler,
  vatSummaryHandler,
  taxBookCsvHandler,
  listSalesInvoicesHandler,
  createSalesInvoiceHandler,
  voidSalesInvoiceHandler,
  balanceSheetHandler,
  listPeriodsHandler,
  closePeriodHandler,
  reopenPeriodHandler,
} from "../controllers/finance.controller.js";

export const financeRoutes: FastifyPluginAsync = async (fastify) => {
  // Proveedores
  fastify.get("/suppliers", listSuppliersHandler);
  fastify.post("/suppliers", createSupplierHandler);
  fastify.get("/suppliers/:id", getSupplierHandler);
  fastify.patch("/suppliers/:id", updateSupplierHandler);
  fastify.delete("/suppliers/:id", deleteSupplierHandler);

  // Compras
  fastify.get("/purchases", listPurchasesHandler);
  fastify.post("/purchases", createPurchaseHandler);
  fastify.get("/purchases/:id", getPurchaseHandler);
  fastify.patch("/purchases/:id", updatePurchaseHandler);
  fastify.post("/purchases/:id/cancel", cancelPurchaseHandler);
  fastify.post("/purchases/:id/receive", receivePurchaseHandler);
  fastify.post("/purchases/:id/payments", purchasePaymentHandler);

  // Gastos
  fastify.get("/expenses", listExpensesHandler);
  fastify.post("/expenses", createExpenseHandler);
  fastify.get("/expenses/:id", getExpenseHandler);
  fastify.patch("/expenses/:id", updateExpenseHandler);
  fastify.post("/expenses/:id/pay", payExpenseHandler);
  fastify.delete("/expenses/:id", deleteExpenseHandler);

  // Caja y bancos
  fastify.get("/cash-accounts", listCashAccountsHandler);
  fastify.post("/cash-accounts", createCashAccountHandler);
  fastify.get("/cash-accounts/:id", getCashAccountHandler);
  fastify.patch("/cash-accounts/:id", updateCashAccountHandler);
  fastify.delete("/cash-accounts/:id", deleteCashAccountHandler);
  fastify.post("/cash-accounts/:id/adjustments", cashAdjustmentHandler);
  fastify.post("/cash-transfers", cashTransferHandler);
  fastify.get("/cash-movements", cashMovementsHandler);

  // Reportes
  fastify.get("/finance/overview", overviewHandler);
  fastify.get("/finance/pnl", pnlHandler);
  fastify.get("/finance/cash-flow", cashFlowHandler);
  fastify.get("/finance/payables", payablesHandler);
  fastify.get("/finance/receivables-aging", receivablesAgingHandler);
  fastify.get("/finance/customers/:customerId/statement", customerStatementHandler);
  fastify.get("/finance/customers/:customerId/credit", customerCreditHandler);
  fastify.get("/finance/export/:report.csv", exportCsvHandler);

  // Contabilidad (Bolivia): libros de IVA, facturas de venta emitidas, estado de situación y cierre de mes
  fastify.get("/finance/tax-books/purchases", purchaseBookHandler);
  fastify.get("/finance/tax-books/sales", salesBookHandler);
  fastify.get("/finance/tax-books/vat", vatSummaryHandler);
  fastify.get("/finance/tax-books/:book.csv", taxBookCsvHandler);
  fastify.get("/finance/sales-invoices", listSalesInvoicesHandler);
  fastify.post("/finance/sales-invoices", createSalesInvoiceHandler);
  fastify.post("/finance/sales-invoices/:id/void", voidSalesInvoiceHandler);
  fastify.get("/finance/balance-sheet", balanceSheetHandler);
  fastify.get("/finance/periods", listPeriodsHandler);
  fastify.post("/finance/periods/close", closePeriodHandler);
  fastify.post("/finance/periods/reopen", reopenPeriodHandler);
};
