-- Montos en Bs como numeric exacto: totales con 2 decimales, precios unitarios con 4.
-- Repetible: cambiar al mismo tipo no hace nada.
BEGIN;
ALTER TABLE "animal_batches" ALTER COLUMN "allocated_cost_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "animal_sales" ALTER COLUMN "amount_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "animals" ALTER COLUMN "purchase_cost_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "batch_cost_snapshots" ALTER COLUMN "food_cost_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "medicine_cost_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "revenue_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "margin_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "margin_per_head_bob" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "margin_per_kg_bob" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "expense_cost_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "origin_cost_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "total_cost_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "cash_accounts" ALTER COLUMN "opening_balance_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "balance_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "cash_movements" ALTER COLUMN "amount_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "balance_after_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "customers" ALTER COLUMN "credit_limit_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "expenses" ALTER COLUMN "amount_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "invoice_non_taxable_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "inventory_movements" ALTER COLUMN "unit_cost_bob" SET DATA TYPE DECIMAL(14,4);
ALTER TABLE "payable_installments" ALTER COLUMN "amount_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "paid_amount_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "plans" ALTER COLUMN "price_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "purchase_lines" ALTER COLUMN "unit_cost_bob" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "total_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "purchase_payments" ALTER COLUMN "amount_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "purchases" ALTER COLUMN "subtotal_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "discount_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "tax_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "total_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "paid_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "invoice_non_taxable_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "sale_execution_lines" ALTER COLUMN "amount_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "sale_executions" ALTER COLUMN "price_per_kg_bob" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "price_per_head_bob" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "estimated_amount_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "sale_payment_installments" ALTER COLUMN "amount_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "paid_amount_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "sale_payment_records" ALTER COLUMN "amount_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "sale_settlements" ALTER COLUMN "official_price_per_kg_bob" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "final_amount_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "sales_invoices" ALTER COLUMN "total_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "discount_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "non_taxable_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "sales_order_lines" ALTER COLUMN "price_per_kg_bob" SET DATA TYPE DECIMAL(14,4);
ALTER TABLE "sales_orders" ALTER COLUMN "price_per_kg_bob" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "price_per_head_bob" SET DATA TYPE DECIMAL(14,4),
ALTER COLUMN "planned_total_amount_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "market_reference_price_bob" SET DATA TYPE DECIMAL(14,4);
ALTER TABLE "subscription_invoices" ALTER COLUMN "amount_bob" SET DATA TYPE DECIMAL(14,2),
ALTER COLUMN "paid_amount_bob" SET DATA TYPE DECIMAL(14,2);
ALTER TABLE "subscriptions" ALTER COLUMN "price_bob" SET DATA TYPE DECIMAL(14,2);
COMMIT;
