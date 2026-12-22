-- Quita los restos de redondeo acumulados en las existencias (4289.899999999997 -> 4289.9). Se puede repetir.
UPDATE "warehouse_stocks" SET "quantity" = ROUND("quantity"::numeric, 3)::double precision WHERE "quantity" <> ROUND("quantity"::numeric, 3)::double precision;
UPDATE "inventory_items" SET "stock" = ROUND("stock"::numeric, 3)::double precision WHERE "stock" <> ROUND("stock"::numeric, 3)::double precision;
UPDATE "inventory_lots" SET "quantity" = ROUND("quantity"::numeric, 3)::double precision WHERE "quantity" <> ROUND("quantity"::numeric, 3)::double precision;
