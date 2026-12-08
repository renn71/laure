-- Línea base: reemplaza el historial anterior, que no se podía aplicar desde cero (queda en git).
-- En una base que ya tiene estas tablas: prisma migrate resolve --applied 20261107000000_baseline
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "FarmRole" AS ENUM ('FARM_ADMIN', 'CARETAKER', 'VETERINARIAN', 'SECURITY', 'WAREHOUSE');

-- CreateEnum
CREATE TYPE "EnvironmentType" AS ENUM ('REPRODUCTION', 'QUARANTINE', 'MATERNITY', 'NURSERY', 'REARING', 'FINISHING', 'OTHER');

-- CreateEnum
CREATE TYPE "AnimalType" AS ENUM ('MOTHER', 'PIGLET', 'BOAR');

-- CreateEnum
CREATE TYPE "AnimalOrigin" AS ENUM ('BORN', 'PURCHASED');

-- CreateEnum
CREATE TYPE "PregnancyCheckMethod" AS ENUM ('ULTRASOUND', 'NO_RETURN', 'VISUAL');

-- CreateEnum
CREATE TYPE "AnimalStatus" AS ENUM ('ALIVE', 'DEAD', 'SOLD', 'DISCARDED');

-- CreateEnum
CREATE TYPE "ObservationType" AS ENUM ('GENERAL', 'DEATH', 'DISEASE', 'BEHAVIOR', 'FEEDING');

-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('MORTALITY', 'DISEASE', 'STOCK_LOW', 'PARTO_INMINENTE', 'DESTETE_URGENTE', 'LOTE_LISTO', 'MADRE_VACIA', 'LOTE_ESTANCIA', 'LOT_EXPIRING', 'HEALTH_DUE', 'TASK_OVERDUE', 'WITHDRAWAL_ACTIVE', 'HEAT_EXPECTED');

-- CreateEnum
CREATE TYPE "InventoryCategory" AS ENUM ('MEDICINE', 'TOOL', 'FOOD', 'OTHER');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('ENTRY', 'EXIT', 'ANIMAL_TREATMENT', 'BATCH_TREATMENT', 'ADJUSTMENT', 'DISCARD', 'TRANSFER_OUT', 'TRANSFER_IN');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('IN_TRANSIT', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InventoryCountStatus" AS ENUM ('DRAFT', 'APPLIED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FoodBagStatus" AS ENUM ('SEALED', 'OPEN', 'EMPTY');

-- CreateEnum
CREATE TYPE "AnimalActivityAction" AS ENUM ('REGISTERED', 'STATUS_CHANGE', 'PEN_MOVE', 'PEN_REMOVED', 'WEIGHT_RECORDED', 'WEIGHT_DELETED', 'FOOD_GIVEN', 'OBSERVATION_ADDED', 'TREATMENT_APPLIED', 'UPDATED');

-- CreateEnum
CREATE TYPE "BatchActivityAction" AS ENUM ('CREATED', 'WEIGHT_RECORDED', 'WEIGHT_DELETED', 'TRANSFERRED', 'TRANSFER_RECEIVED', 'CLOSED', 'SOLD', 'QUANTITY_UPDATED', 'PEN_ASSIGNED', 'FOOD_GIVEN', 'OBSERVATION_ADDED', 'TREATMENT_APPLIED', 'UPDATED');

-- CreateEnum
CREATE TYPE "BatchOrigin" AS ENUM ('WEANING', 'EXTERNAL', 'TRANSFER');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('ACTIVE', 'TRANSFERRED', 'SOLD', 'CLOSED');

-- CreateEnum
CREATE TYPE "BatchWeightTier" AS ENUM ('HEAVY', 'MEDIUM', 'LIGHT');

-- CreateEnum
CREATE TYPE "CycleStatus" AS ENUM ('OPEN', 'GESTATING', 'LACTATING', 'WEANED', 'FAILED');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('NATURAL', 'AI');

-- CreateEnum
CREATE TYPE "CustomerType" AS ENUM ('FRIGORIFICO', 'TRADER', 'DIRECT', 'EXPORT', 'OTHER');

-- CreateEnum
CREATE TYPE "SalesOrderStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'PARTIALLY_DISPATCHED', 'DISPATCHED', 'SETTLED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SaleExecutionStatus" AS ENUM ('DISPATCHED', 'SETTLED');

-- CreateEnum
CREATE TYPE "SaleSettlementStatus" AS ENUM ('PENDING', 'CONFIRMED');

-- CreateEnum
CREATE TYPE "PaymentTrigger" AS ENUM ('ON_DISPATCH', 'ON_SLAUGHTERHOUSE_WEIGHT', 'ON_DELIVERY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "PaymentStructure" AS ENUM ('SINGLE', 'INSTALLMENTS');

-- CreateEnum
CREATE TYPE "PaymentInstallmentStatus" AS ENUM ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE');

-- CreateEnum
CREATE TYPE "AllocationMode" AS ENUM ('AUTO_FIFO_ENV', 'MANUAL_BATCHES', 'ASSIGN_AT_EXECUTE');

-- CreateEnum
CREATE TYPE "PricingMode" AS ENUM ('LIVE_WEIGHT', 'CARCASS_WEIGHT', 'PER_HEAD', 'FIXED_TOTAL');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'TRANSFER', 'CHECK', 'DEPOSIT', 'OTHER');

-- CreateEnum
CREATE TYPE "SupplierType" AS ENUM ('FEED', 'MEDICINE', 'GENETICS', 'SERVICES', 'EQUIPMENT', 'TRANSPORT', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentTerms" AS ENUM ('CASH', 'CREDIT');

-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('DRAFT', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PurchaseCategory" AS ENUM ('FEED', 'MEDICINE', 'GENETICS', 'EQUIPMENT', 'SERVICES', 'OTHER');

-- CreateEnum
CREATE TYPE "ExpenseType" AS ENUM ('PAYROLL', 'UTILITIES', 'TRANSPORT', 'MAINTENANCE', 'TAXES', 'RENT', 'FINANCIAL', 'VETERINARY', 'ADMIN', 'OTHER');

-- CreateEnum
CREATE TYPE "CashAccountType" AS ENUM ('CASH', 'BANK');

-- CreateEnum
CREATE TYPE "CashDirection" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "CashSource" AS ENUM ('SALE_PAYMENT', 'PURCHASE_PAYMENT', 'EXPENSE', 'TRANSFER_IN', 'TRANSFER_OUT', 'ADJUSTMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "PayableStatus" AS ENUM ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "TaskType" AS ENUM ('FEEDING', 'VACCINATION', 'WEIGHING', 'CLEANING', 'MOVE', 'INSEMINATION', 'WEANING', 'MAINTENANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "DevicePlatform" AS ENUM ('IOS', 'ANDROID', 'WEB');

-- CreateEnum
CREATE TYPE "PlanInterval" AS ENUM ('MONTHLY', 'YEARLY');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIALING', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SubscriptionInvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PAID', 'OVERDUE', 'VOID');

-- CreateEnum
CREATE TYPE "HealthTargetType" AS ENUM ('MOTHER', 'BOAR', 'BATCH');

-- CreateEnum
CREATE TYPE "HealthAnchor" AS ENUM ('DAYS_AFTER_SERVICE', 'DAYS_BEFORE_FARROW', 'DAYS_AFTER_FARROW', 'DAYS_AFTER_WEANING', 'BATCH_AGE_DAYS', 'EVERY_N_DAYS');

-- CreateEnum
CREATE TYPE "ReproLossType" AS ENUM ('RETURN_TO_HEAT', 'ABORTION', 'NOT_PREGNANT', 'MOTHER_DEATH', 'OTHER');

-- CreateEnum
CREATE TYPE "DemoRequestStatus" AS ENUM ('NEW', 'CONTACTED', 'SCHEDULED', 'WON', 'DISCARDED');

-- CreateEnum
CREATE TYPE "SalesInvoiceStatus" AS ENUM ('VALID', 'VOIDED');

-- CreateTable
CREATE TABLE "farms" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT '',
    "country" TEXT NOT NULL DEFAULT 'BO',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "retroactive_limit_days" INTEGER NOT NULL DEFAULT 30,
    "enabled_modules" JSONB,
    "inventory_settings" JSONB,
    "inventory_settings_locks" JSONB,
    "site_plan" JSONB,

    CONSTRAINT "farms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "environments" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "type" "EnvironmentType" NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "environments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "barns" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "environment_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "rows" INTEGER NOT NULL,
    "cols" INTEGER NOT NULL,
    "notes" TEXT,
    "layout" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "barns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pens" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "barn_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "row" INTEGER NOT NULL,
    "col" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'empty',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "animals" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "pen_id" TEXT,
    "ear_tag" TEXT NOT NULL,
    "type" "AnimalType" NOT NULL,
    "status" "AnimalStatus" NOT NULL DEFAULT 'ALIVE',
    "breed" TEXT,
    "birth_date" TIMESTAMP(3),
    "weight" DOUBLE PRECISION,
    "notes" TEXT,
    "line" TEXT,
    "sire_id" TEXT,
    "dam_id" TEXT,
    "origin" "AnimalOrigin" NOT NULL DEFAULT 'BORN',
    "entry_date" TIMESTAMP(3),
    "purchase_cost_bob" DECIMAL(14,2),
    "exit_date" TIMESTAMP(3),
    "exit_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "animals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "animal_activity_logs" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "animal_id" TEXT NOT NULL,
    "user_id" TEXT,
    "action" "AnimalActivityAction" NOT NULL,
    "details" JSONB,
    "notes" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "animal_activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "animal_location_history" (
    "id" TEXT NOT NULL,
    "animal_id" TEXT NOT NULL,
    "pen_id" TEXT NOT NULL,
    "entered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exited_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "animal_location_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "platform_level" TEXT,
    "active_farm_id" TEXT,
    "token_version" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "observations" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "pen_id" TEXT,
    "animal_id" TEXT,
    "user_id" TEXT,
    "cycle_id" TEXT,
    "type" "ObservationType" NOT NULL,
    "notes" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "observations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alerts" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "type" "AlertType" NOT NULL,
    "severity" "AlertSeverity" NOT NULL,
    "pen_id" TEXT,
    "animal_id" TEXT,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weight_records" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "animal_id" TEXT NOT NULL,
    "user_id" TEXT,
    "cycle_id" TEXT,
    "weight" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "weight_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_items" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "InventoryCategory" NOT NULL,
    "unit" TEXT NOT NULL,
    "withdrawal_days" INTEGER,
    "stock" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "min_stock" DOUBLE PRECISION,
    "notes" TEXT,
    "specs" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_movements" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "animal_id" TEXT,
    "batch_id" TEXT,
    "user_id" TEXT,
    "cycle_id" TEXT,
    "warehouse_id" TEXT,
    "target_warehouse_id" TEXT,
    "transfer_id" TEXT,
    "count_id" TEXT,
    "type" "MovementType" NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "balance_after" DOUBLE PRECISION,
    "unit_cost_bob" DECIMAL(14,4),
    "notes" TEXT,
    "diagnosis" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouses" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "location" TEXT,
    "responsible_id" TEXT,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouse_stocks" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "min_stock" DOUBLE PRECISION,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warehouse_stocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouse_members" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "warehouse_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_transfers" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "from_warehouse_id" TEXT NOT NULL,
    "to_warehouse_id" TEXT NOT NULL,
    "status" "TransferStatus" NOT NULL,
    "notes" TEXT,
    "created_by_id" TEXT,
    "received_by_id" TEXT,
    "sent_at" TIMESTAMP(3) NOT NULL,
    "received_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_transfer_lines" (
    "id" TEXT NOT NULL,
    "transfer_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "inventory_transfer_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_counts" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "warehouse_id" TEXT NOT NULL,
    "status" "InventoryCountStatus" NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "created_by_id" TEXT,
    "applied_by_id" TEXT,
    "applied_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_counts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_count_lines" (
    "id" TEXT NOT NULL,
    "count_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "system_quantity" DOUBLE PRECISION NOT NULL,
    "counted_quantity" DOUBLE PRECISION,

    CONSTRAINT "inventory_count_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farm_memberships" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "role" "FarmRole" NOT NULL,
    "extra_permissions" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farm_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "permissions" JSONB NOT NULL DEFAULT '[]',
    "is_admin" BOOLEAN NOT NULL DEFAULT false,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "legacy_role" "FarmRole",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_roles" (
    "membership_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,

    CONSTRAINT "membership_roles_pkey" PRIMARY KEY ("membership_id","role_id")
);

-- CreateTable
CREATE TABLE "food_bags" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "warehouse_id" TEXT,
    "bag_number" INTEGER NOT NULL,
    "weight_kg" DOUBLE PRECISION NOT NULL,
    "status" "FoodBagStatus" NOT NULL DEFAULT 'SEALED',
    "opened_at" TIMESTAMP(3),
    "empty_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "food_bags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "food_consumptions" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "bag_id" TEXT NOT NULL,
    "pen_id" TEXT,
    "batch_id" TEXT,
    "user_id" TEXT,
    "cycle_id" TEXT,
    "quantity_kg" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "food_consumptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "animal_batches" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "environment_id" TEXT NOT NULL,
    "pen_id" TEXT,
    "origin" "BatchOrigin" NOT NULL,
    "status" "BatchStatus" NOT NULL DEFAULT 'ACTIVE',
    "initial_quantity" INTEGER NOT NULL,
    "current_quantity" INTEGER NOT NULL,
    "avg_entry_weight_kg" DOUBLE PRECISION,
    "avg_current_weight_kg" DOUBLE PRECISION,
    "weight_tier" "BatchWeightTier",
    "entry_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mother_animal_id" TEXT,
    "cycle_id" TEXT,
    "source_batch_id" TEXT,
    "birth_date" TIMESTAMP(3),
    "inherited_cost" JSONB,
    "allocated_cost_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "withdrawal_until" TIMESTAMP(3),
    "close_reason" TEXT,
    "closed_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "animal_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_weight_records" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "user_id" TEXT,
    "avg_weight_kg" DOUBLE PRECISION NOT NULL,
    "quantity" INTEGER NOT NULL,
    "notes" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_weight_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_activity_logs" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "user_id" TEXT,
    "action" "BatchActivityAction" NOT NULL,
    "details" JSONB,
    "notes" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reproductive_cycles" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "mother_animal_id" TEXT NOT NULL,
    "cycle_number" INTEGER NOT NULL,
    "status" "CycleStatus" NOT NULL DEFAULT 'OPEN',
    "service_date" TIMESTAMP(3),
    "service_type" "ServiceType",
    "boar_animal_id" TEXT,
    "expected_farrow_date" TIMESTAMP(3),
    "actual_farrow_date" TIMESTAMP(3),
    "born_alive" INTEGER,
    "born_dead" INTEGER,
    "avg_birth_weight_kg" DOUBLE PRECISION,
    "born_mummified" INTEGER,
    "fostered_in" INTEGER,
    "fostered_out" INTEGER,
    "pre_weaning_deaths" INTEGER,
    "pregnancy_check_date" TIMESTAMP(3),
    "pregnancy_check_method" "PregnancyCheckMethod",
    "pregnancy_confirmed" BOOLEAN,
    "failure_type" "ReproLossType",
    "failure_date" TIMESTAMP(3),
    "service_group_id" TEXT,
    "weaning_date" TIMESTAMP(3),
    "weaned_count" INTEGER,
    "avg_weaning_weight_kg" DOUBLE PRECISION,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reproductive_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_cycle_links" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "cycle_id" TEXT NOT NULL,
    "piglet_count" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_cycle_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legal_name" TEXT,
    "nit" TEXT,
    "customer_type" "CustomerType" NOT NULL,
    "contact_name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "city" TEXT,
    "department" TEXT,
    "senasag_code" TEXT,
    "owner_name" TEXT,
    "senasag_registered" BOOLEAN NOT NULL DEFAULT false,
    "payment_terms" "PaymentTerms" NOT NULL DEFAULT 'CASH',
    "credit_limit_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "credit_term_days" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_orders" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "destination_customer_id" TEXT,
    "environment_id" TEXT NOT NULL,
    "status" "SalesOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "allocation_mode" "AllocationMode" NOT NULL DEFAULT 'AUTO_FIFO_ENV',
    "weight_tier" "BatchWeightTier",
    "min_avg_weight_kg" DOUBLE PRECISION,
    "pricing_mode" "PricingMode" NOT NULL DEFAULT 'LIVE_WEIGHT',
    "price_per_kg_bob" DECIMAL(14,4),
    "price_per_head_bob" DECIMAL(14,4),
    "planned_total_amount_bob" DECIMAL(14,2),
    "planned_head_count" INTEGER NOT NULL,
    "planned_avg_weight_kg" DOUBLE PRECISION,
    "planned_date" TIMESTAMP(3),
    "payment_trigger" "PaymentTrigger" NOT NULL DEFAULT 'ON_SLAUGHTERHOUSE_WEIGHT',
    "payment_structure" "PaymentStructure" NOT NULL DEFAULT 'SINGLE',
    "installment_count" INTEGER,
    "installment_plan_notes" TEXT,
    "market_reference_price_bob" DECIMAL(14,4),
    "negotiation_notes" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_order_lines" (
    "id" TEXT NOT NULL,
    "sales_order_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "planned_head_count" INTEGER NOT NULL,
    "price_per_kg_bob" DECIMAL(14,4),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_executions" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "sales_order_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "status" "SaleExecutionStatus" NOT NULL DEFAULT 'DISPATCHED',
    "executed_at" TIMESTAMP(3) NOT NULL,
    "pricing_mode" "PricingMode" NOT NULL,
    "price_per_kg_bob" DECIMAL(14,4),
    "price_per_head_bob" DECIMAL(14,4),
    "farm_head_count" INTEGER NOT NULL,
    "farm_total_weight_kg" DOUBLE PRECISION NOT NULL,
    "farm_avg_weight_kg" DOUBLE PRECISION NOT NULL,
    "shrink_pct" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "farm_net_weight_kg" DOUBLE PRECISION NOT NULL,
    "estimated_amount_bob" DECIMAL(14,2) NOT NULL,
    "transfer_form_ref" TEXT,
    "price_adjustment_reason" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_weigh_records" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "sequence_number" INTEGER NOT NULL,
    "weight_kg" DOUBLE PRECISION NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_weigh_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_gma_guides" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "guide_number" TEXT NOT NULL,
    "internal_guide_number" TEXT,
    "issued_at" TIMESTAMP(3) NOT NULL,
    "valid_until_at" TIMESTAMP(3) NOT NULL,
    "applicant_name" TEXT NOT NULL,
    "applicant_ci" TEXT NOT NULL,
    "origin_farm_name" TEXT NOT NULL,
    "origin_senasag_code" TEXT,
    "origin_location" TEXT,
    "origin_owner_name" TEXT,
    "destination_name" TEXT NOT NULL,
    "destination_senasag_code" TEXT,
    "destination_location" TEXT,
    "destination_owner_name" TEXT,
    "vehicle_plate" TEXT NOT NULL,
    "rta_number" TEXT,
    "driver_name" TEXT,
    "driver_ci" TEXT,
    "count_under_6_male" INTEGER NOT NULL DEFAULT 0,
    "count_under_6_female" INTEGER NOT NULL DEFAULT 0,
    "count_7_to_24" INTEGER NOT NULL DEFAULT 0,
    "count_over_24" INTEGER NOT NULL DEFAULT 0,
    "total_swine" INTEGER NOT NULL,
    "issued_by_name" TEXT,
    "local_office_name" TEXT,
    "local_office_code" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_gma_guides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_execution_lines" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "head_count" INTEGER NOT NULL,
    "gross_weight_kg" DOUBLE PRECISION,
    "net_weight_kg" DOUBLE PRECISION,
    "amount_bob" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "sale_execution_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_settlements" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "status" "SaleSettlementStatus" NOT NULL DEFAULT 'PENDING',
    "settled_at" TIMESTAMP(3) NOT NULL,
    "slaughterhouse_gross_weight_kg" DOUBLE PRECISION NOT NULL,
    "shrink_pct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "slaughterhouse_net_weight_kg" DOUBLE PRECISION NOT NULL,
    "official_price_per_kg_bob" DECIMAL(14,4),
    "final_amount_bob" DECIMAL(14,2) NOT NULL,
    "weight_difference_kg" DOUBLE PRECISION,
    "settlement_notes" TEXT,
    "verified_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_settlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_payment_installments" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "installment_number" INTEGER NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "amount_bob" DECIMAL(14,2) NOT NULL,
    "paid_amount_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "PaymentInstallmentStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" TIMESTAMP(3),
    "payment_method" "PaymentMethod",
    "payment_reference" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_payment_installments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_payment_records" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "installment_id" TEXT,
    "amount_bob" DECIMAL(14,2) NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL,
    "payment_reference" TEXT,
    "paid_at" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_payment_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batch_cost_snapshots" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "sale_execution_line_id" TEXT NOT NULL,
    "food_cost_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "medicine_cost_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "food_kg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "medicine_units" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "expense_cost_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "origin_cost_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total_cost_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "revenue_bob" DECIMAL(14,2) NOT NULL,
    "margin_bob" DECIMAL(14,2) NOT NULL,
    "margin_per_head_bob" DECIMAL(14,4),
    "margin_per_kg_bob" DECIMAL(14,4),
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_cost_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legal_name" TEXT,
    "nit" TEXT,
    "supplier_type" "SupplierType" NOT NULL,
    "contact_name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "city" TEXT,
    "default_terms" "PaymentTerms" NOT NULL DEFAULT 'CASH',
    "credit_days" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchases" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "cash_account_id" TEXT,
    "category" "PurchaseCategory" NOT NULL,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'DRAFT',
    "document_number" TEXT,
    "invoice_number" TEXT,
    "invoice_auth_code" TEXT,
    "invoice_non_taxable_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "purchased_at" TIMESTAMP(3) NOT NULL,
    "terms" "PaymentTerms" NOT NULL DEFAULT 'CASH',
    "credit_days" INTEGER NOT NULL DEFAULT 0,
    "installment_count" INTEGER NOT NULL DEFAULT 1,
    "subtotal_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discount_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "tax_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paid_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "applies_to_stock" BOOLEAN NOT NULL DEFAULT true,
    "warehouse_id" TEXT,
    "notes" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_lines" (
    "id" TEXT NOT NULL,
    "purchase_id" TEXT NOT NULL,
    "item_id" TEXT,
    "description" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'u',
    "unit_cost_bob" DECIMAL(14,4) NOT NULL,
    "total_bob" DECIMAL(14,2) NOT NULL,
    "bag_weight_kg" DOUBLE PRECISION,

    CONSTRAINT "purchase_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payable_installments" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "purchase_id" TEXT NOT NULL,
    "installment_number" INTEGER NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "amount_bob" DECIMAL(14,2) NOT NULL,
    "paid_amount_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "PayableStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payable_installments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_payments" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "purchase_id" TEXT NOT NULL,
    "installment_id" TEXT,
    "cash_account_id" TEXT,
    "amount_bob" DECIMAL(14,2) NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL,
    "payment_reference" TEXT,
    "paid_at" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchase_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "supplier_id" TEXT,
    "cash_account_id" TEXT,
    "batch_id" TEXT,
    "type" "ExpenseType" NOT NULL,
    "concept" TEXT NOT NULL,
    "amount_bob" DECIMAL(14,2) NOT NULL,
    "incurred_at" TIMESTAMP(3) NOT NULL,
    "terms" "PaymentTerms" NOT NULL DEFAULT 'CASH',
    "is_paid" BOOLEAN NOT NULL DEFAULT true,
    "due_date" TIMESTAMP(3),
    "paid_at" TIMESTAMP(3),
    "payment_method" "PaymentMethod",
    "document_ref" TEXT,
    "invoice_number" TEXT,
    "invoice_auth_code" TEXT,
    "invoice_nit" TEXT,
    "invoice_name" TEXT,
    "invoice_non_taxable_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_accounts" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "CashAccountType" NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BOB',
    "bank_name" TEXT,
    "account_number" TEXT,
    "opening_balance_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "balance_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_movements" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "cash_account_id" TEXT NOT NULL,
    "direction" "CashDirection" NOT NULL,
    "source" "CashSource" NOT NULL,
    "amount_bob" DECIMAL(14,2) NOT NULL,
    "balance_after_bob" DECIMAL(14,2) NOT NULL,
    "concept" TEXT NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "purchase_id" TEXT,
    "expense_id" TEXT,
    "sale_payment_id" TEXT,
    "transfer_group_id" TEXT,
    "payment_method" "PaymentMethod",
    "reference" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cash_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "farm_tasks" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" "TaskType" NOT NULL DEFAULT 'OTHER',
    "priority" "TaskPriority" NOT NULL DEFAULT 'NORMAL',
    "status" "TaskStatus" NOT NULL DEFAULT 'PENDING',
    "due_date" TIMESTAMP(3),
    "assigned_to_id" TEXT,
    "created_by_id" TEXT,
    "pen_id" TEXT,
    "batch_id" TEXT,
    "animal_id" TEXT,
    "inventory_item_id" TEXT,
    "completed_at" TIMESTAMP(3),
    "completion_notes" TEXT,
    "recurrence_days" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farm_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" "DevicePlatform" NOT NULL,
    "device_name" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_logs" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "user_id" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "data" JSONB,
    "alert_id" TEXT,
    "delivered" BOOLEAN NOT NULL DEFAULT false,
    "error" TEXT,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plans" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price_bob" DECIMAL(14,2) NOT NULL,
    "interval" "PlanInterval" NOT NULL DEFAULT 'MONTHLY',
    "trial_days" INTEGER NOT NULL DEFAULT 14,
    "max_users" INTEGER,
    "max_animals" INTEGER,
    "max_barns" INTEGER,
    "features" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIALING',
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trial_ends_at" TIMESTAMP(3),
    "current_period_start" TIMESTAMP(3) NOT NULL,
    "current_period_end" TIMESTAMP(3) NOT NULL,
    "cancelled_at" TIMESTAMP(3),
    "suspended_at" TIMESTAMP(3),
    "price_bob" DECIMAL(14,2) NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_invoices" (
    "id" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "status" "SubscriptionInvoiceStatus" NOT NULL DEFAULT 'ISSUED',
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "amount_bob" DECIMAL(14,2) NOT NULL,
    "paid_amount_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paid_at" TIMESTAMP(3),
    "payment_method" "PaymentMethod",
    "payment_reference" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscription_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_protocols" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "target_type" "HealthTargetType" NOT NULL,
    "anchor" "HealthAnchor" NOT NULL,
    "offset_days" INTEGER NOT NULL,
    "inventory_item_id" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_protocols_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_groups" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "foster_transfers" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "from_cycle_id" TEXT NOT NULL,
    "to_cycle_id" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "transferred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "foster_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "demo_requests" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "farm_name" TEXT NOT NULL,
    "city" TEXT,
    "herd_size" TEXT,
    "message" TEXT,
    "status" "DemoRequestStatus" NOT NULL DEFAULT 'NEW',
    "notes" TEXT,
    "contacted_at" TIMESTAMP(3),
    "ip" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "demo_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "status_code" INTEGER,
    "response" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycle_services" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "cycle_id" TEXT NOT NULL,
    "service_date" TIMESTAMP(3) NOT NULL,
    "service_type" "ServiceType" NOT NULL,
    "boar_animal_id" TEXT,
    "dose_code" TEXT,
    "technician" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cycle_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "animal_sales" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "animal_id" TEXT NOT NULL,
    "customer_id" TEXT,
    "sold_at" TIMESTAMP(3) NOT NULL,
    "weight_kg" DOUBLE PRECISION,
    "amount_bob" DECIMAL(14,2) NOT NULL,
    "payment_method" "PaymentMethod",
    "cash_account_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "animal_sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_invoices" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "customer_id" TEXT,
    "sale_execution_id" TEXT,
    "animal_sale_id" TEXT,
    "invoice_number" TEXT NOT NULL,
    "auth_code" TEXT,
    "issued_at" TIMESTAMP(3) NOT NULL,
    "buyer_nit" TEXT NOT NULL,
    "buyer_complement" TEXT,
    "buyer_name" TEXT NOT NULL,
    "total_bob" DECIMAL(14,2) NOT NULL,
    "discount_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "non_taxable_bob" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "SalesInvoiceStatus" NOT NULL DEFAULT 'VALID',
    "voided_at" TIMESTAMP(3),
    "void_reason" TEXT,
    "notes" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounting_periods" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "closed_at" TIMESTAMP(3),
    "closed_by_id" TEXT,
    "reopened_at" TIMESTAMP(3),
    "reopened_by_id" TEXT,
    "reopen_reason" TEXT,
    "summary" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounting_periods_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "environments_farm_id_idx" ON "environments"("farm_id");

-- CreateIndex
CREATE UNIQUE INDEX "environments_farm_id_code_key" ON "environments"("farm_id", "code");

-- CreateIndex
CREATE INDEX "barns_farm_id_idx" ON "barns"("farm_id");

-- CreateIndex
CREATE INDEX "barns_environment_id_idx" ON "barns"("environment_id");

-- CreateIndex
CREATE UNIQUE INDEX "barns_farm_id_code_key" ON "barns"("farm_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "pens_code_key" ON "pens"("code");

-- CreateIndex
CREATE INDEX "pens_farm_id_idx" ON "pens"("farm_id");

-- CreateIndex
CREATE INDEX "pens_barn_id_idx" ON "pens"("barn_id");

-- CreateIndex
CREATE UNIQUE INDEX "pens_barn_id_row_col_key" ON "pens"("barn_id", "row", "col");

-- CreateIndex
CREATE INDEX "animals_farm_id_idx" ON "animals"("farm_id");

-- CreateIndex
CREATE INDEX "animals_pen_id_idx" ON "animals"("pen_id");

-- CreateIndex
CREATE INDEX "animals_farm_id_status_idx" ON "animals"("farm_id", "status");

-- CreateIndex
CREATE INDEX "animals_farm_id_type_idx" ON "animals"("farm_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "animals_farm_id_ear_tag_key" ON "animals"("farm_id", "ear_tag");

-- CreateIndex
CREATE INDEX "animal_activity_logs_animal_id_idx" ON "animal_activity_logs"("animal_id");

-- CreateIndex
CREATE INDEX "animal_activity_logs_farm_id_idx" ON "animal_activity_logs"("farm_id");

-- CreateIndex
CREATE INDEX "animal_activity_logs_animal_id_recorded_at_idx" ON "animal_activity_logs"("animal_id", "recorded_at");

-- CreateIndex
CREATE INDEX "animal_location_history_animal_id_idx" ON "animal_location_history"("animal_id");

-- CreateIndex
CREATE INDEX "animal_location_history_pen_id_idx" ON "animal_location_history"("pen_id");

-- CreateIndex
CREATE INDEX "animal_location_history_animal_id_exited_at_idx" ON "animal_location_history"("animal_id", "exited_at");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "observations_farm_id_idx" ON "observations"("farm_id");

-- CreateIndex
CREATE INDEX "observations_animal_id_idx" ON "observations"("animal_id");

-- CreateIndex
CREATE INDEX "observations_pen_id_idx" ON "observations"("pen_id");

-- CreateIndex
CREATE INDEX "observations_cycle_id_idx" ON "observations"("cycle_id");

-- CreateIndex
CREATE INDEX "observations_farm_id_recorded_at_idx" ON "observations"("farm_id", "recorded_at");

-- CreateIndex
CREATE INDEX "alerts_farm_id_idx" ON "alerts"("farm_id");

-- CreateIndex
CREATE INDEX "alerts_farm_id_is_read_idx" ON "alerts"("farm_id", "is_read");

-- CreateIndex
CREATE INDEX "alerts_farm_id_type_created_at_idx" ON "alerts"("farm_id", "type", "created_at");

-- CreateIndex
CREATE INDEX "weight_records_animal_id_idx" ON "weight_records"("animal_id");

-- CreateIndex
CREATE INDEX "weight_records_farm_id_idx" ON "weight_records"("farm_id");

-- CreateIndex
CREATE INDEX "weight_records_cycle_id_idx" ON "weight_records"("cycle_id");

-- CreateIndex
CREATE INDEX "weight_records_animal_id_recorded_at_idx" ON "weight_records"("animal_id", "recorded_at");

-- CreateIndex
CREATE INDEX "weight_records_farm_id_recorded_at_idx" ON "weight_records"("farm_id", "recorded_at");

-- CreateIndex
CREATE INDEX "inventory_items_farm_id_idx" ON "inventory_items"("farm_id");

-- CreateIndex
CREATE INDEX "inventory_items_farm_id_category_idx" ON "inventory_items"("farm_id", "category");

-- CreateIndex
CREATE INDEX "inventory_movements_farm_id_idx" ON "inventory_movements"("farm_id");

-- CreateIndex
CREATE INDEX "inventory_movements_item_id_idx" ON "inventory_movements"("item_id");

-- CreateIndex
CREATE INDEX "inventory_movements_warehouse_id_idx" ON "inventory_movements"("warehouse_id");

-- CreateIndex
CREATE INDEX "inventory_movements_target_warehouse_id_idx" ON "inventory_movements"("target_warehouse_id");

-- CreateIndex
CREATE INDEX "inventory_movements_transfer_id_idx" ON "inventory_movements"("transfer_id");

-- CreateIndex
CREATE INDEX "inventory_movements_count_id_idx" ON "inventory_movements"("count_id");

-- CreateIndex
CREATE INDEX "inventory_movements_animal_id_idx" ON "inventory_movements"("animal_id");

-- CreateIndex
CREATE INDEX "inventory_movements_batch_id_idx" ON "inventory_movements"("batch_id");

-- CreateIndex
CREATE INDEX "inventory_movements_cycle_id_idx" ON "inventory_movements"("cycle_id");

-- CreateIndex
CREATE INDEX "inventory_movements_farm_id_recorded_at_idx" ON "inventory_movements"("farm_id", "recorded_at");

-- CreateIndex
CREATE INDEX "warehouses_farm_id_idx" ON "warehouses"("farm_id");

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_farm_id_name_key" ON "warehouses"("farm_id", "name");

-- CreateIndex
CREATE INDEX "warehouse_stocks_farm_id_idx" ON "warehouse_stocks"("farm_id");

-- CreateIndex
CREATE INDEX "warehouse_stocks_item_id_idx" ON "warehouse_stocks"("item_id");

-- CreateIndex
CREATE UNIQUE INDEX "warehouse_stocks_warehouse_id_item_id_key" ON "warehouse_stocks"("warehouse_id", "item_id");

-- CreateIndex
CREATE INDEX "warehouse_members_farm_id_user_id_idx" ON "warehouse_members"("farm_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "warehouse_members_warehouse_id_user_id_key" ON "warehouse_members"("warehouse_id", "user_id");

-- CreateIndex
CREATE INDEX "inventory_transfers_farm_id_status_idx" ON "inventory_transfers"("farm_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_transfers_farm_id_number_key" ON "inventory_transfers"("farm_id", "number");

-- CreateIndex
CREATE INDEX "inventory_transfer_lines_transfer_id_idx" ON "inventory_transfer_lines"("transfer_id");

-- CreateIndex
CREATE INDEX "inventory_counts_farm_id_status_idx" ON "inventory_counts"("farm_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_counts_farm_id_number_key" ON "inventory_counts"("farm_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_count_lines_count_id_item_id_key" ON "inventory_count_lines"("count_id", "item_id");

-- CreateIndex
CREATE INDEX "farm_memberships_farm_id_idx" ON "farm_memberships"("farm_id");

-- CreateIndex
CREATE INDEX "farm_memberships_user_id_idx" ON "farm_memberships"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "farm_memberships_user_id_farm_id_key" ON "farm_memberships"("user_id", "farm_id");

-- CreateIndex
CREATE INDEX "roles_farm_id_idx" ON "roles"("farm_id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_farm_id_name_key" ON "roles"("farm_id", "name");

-- CreateIndex
CREATE INDEX "membership_roles_role_id_idx" ON "membership_roles"("role_id");

-- CreateIndex
CREATE INDEX "food_bags_farm_id_idx" ON "food_bags"("farm_id");

-- CreateIndex
CREATE INDEX "food_bags_item_id_idx" ON "food_bags"("item_id");

-- CreateIndex
CREATE INDEX "food_consumptions_farm_id_idx" ON "food_consumptions"("farm_id");

-- CreateIndex
CREATE INDEX "food_consumptions_bag_id_idx" ON "food_consumptions"("bag_id");

-- CreateIndex
CREATE INDEX "food_consumptions_pen_id_idx" ON "food_consumptions"("pen_id");

-- CreateIndex
CREATE INDEX "food_consumptions_batch_id_idx" ON "food_consumptions"("batch_id");

-- CreateIndex
CREATE INDEX "food_consumptions_cycle_id_idx" ON "food_consumptions"("cycle_id");

-- CreateIndex
CREATE INDEX "food_consumptions_farm_id_recorded_at_idx" ON "food_consumptions"("farm_id", "recorded_at");

-- CreateIndex
CREATE INDEX "animal_batches_farm_id_idx" ON "animal_batches"("farm_id");

-- CreateIndex
CREATE INDEX "animal_batches_farm_id_status_idx" ON "animal_batches"("farm_id", "status");

-- CreateIndex
CREATE INDEX "animal_batches_environment_id_idx" ON "animal_batches"("environment_id");

-- CreateIndex
CREATE INDEX "animal_batches_pen_id_idx" ON "animal_batches"("pen_id");

-- CreateIndex
CREATE INDEX "animal_batches_cycle_id_idx" ON "animal_batches"("cycle_id");

-- CreateIndex
CREATE INDEX "animal_batches_mother_animal_id_idx" ON "animal_batches"("mother_animal_id");

-- CreateIndex
CREATE INDEX "animal_batches_source_batch_id_idx" ON "animal_batches"("source_batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "animal_batches_farm_id_code_key" ON "animal_batches"("farm_id", "code");

-- CreateIndex
CREATE INDEX "batch_weight_records_batch_id_idx" ON "batch_weight_records"("batch_id");

-- CreateIndex
CREATE INDEX "batch_weight_records_farm_id_idx" ON "batch_weight_records"("farm_id");

-- CreateIndex
CREATE INDEX "batch_weight_records_batch_id_recorded_at_idx" ON "batch_weight_records"("batch_id", "recorded_at");

-- CreateIndex
CREATE INDEX "batch_activity_logs_batch_id_idx" ON "batch_activity_logs"("batch_id");

-- CreateIndex
CREATE INDEX "batch_activity_logs_farm_id_idx" ON "batch_activity_logs"("farm_id");

-- CreateIndex
CREATE INDEX "batch_activity_logs_batch_id_recorded_at_idx" ON "batch_activity_logs"("batch_id", "recorded_at");

-- CreateIndex
CREATE INDEX "reproductive_cycles_farm_id_idx" ON "reproductive_cycles"("farm_id");

-- CreateIndex
CREATE INDEX "reproductive_cycles_mother_animal_id_idx" ON "reproductive_cycles"("mother_animal_id");

-- CreateIndex
CREATE INDEX "reproductive_cycles_farm_id_status_idx" ON "reproductive_cycles"("farm_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "reproductive_cycles_mother_animal_id_cycle_number_key" ON "reproductive_cycles"("mother_animal_id", "cycle_number");

-- CreateIndex
CREATE INDEX "batch_cycle_links_farm_id_idx" ON "batch_cycle_links"("farm_id");

-- CreateIndex
CREATE INDEX "batch_cycle_links_batch_id_idx" ON "batch_cycle_links"("batch_id");

-- CreateIndex
CREATE INDEX "batch_cycle_links_cycle_id_idx" ON "batch_cycle_links"("cycle_id");

-- CreateIndex
CREATE UNIQUE INDEX "batch_cycle_links_batch_id_cycle_id_key" ON "batch_cycle_links"("batch_id", "cycle_id");

-- CreateIndex
CREATE INDEX "customers_farm_id_idx" ON "customers"("farm_id");

-- CreateIndex
CREATE INDEX "customers_farm_id_is_active_idx" ON "customers"("farm_id", "is_active");

-- CreateIndex
CREATE INDEX "sales_orders_farm_id_idx" ON "sales_orders"("farm_id");

-- CreateIndex
CREATE INDEX "sales_orders_farm_id_status_idx" ON "sales_orders"("farm_id", "status");

-- CreateIndex
CREATE INDEX "sales_orders_customer_id_idx" ON "sales_orders"("customer_id");

-- CreateIndex
CREATE INDEX "sales_order_lines_sales_order_id_idx" ON "sales_order_lines"("sales_order_id");

-- CreateIndex
CREATE INDEX "sales_order_lines_batch_id_idx" ON "sales_order_lines"("batch_id");

-- CreateIndex
CREATE INDEX "sale_executions_farm_id_idx" ON "sale_executions"("farm_id");

-- CreateIndex
CREATE INDEX "sale_executions_sales_order_id_idx" ON "sale_executions"("sales_order_id");

-- CreateIndex
CREATE INDEX "sale_executions_customer_id_idx" ON "sale_executions"("customer_id");

-- CreateIndex
CREATE INDEX "sale_weigh_records_sale_execution_id_idx" ON "sale_weigh_records"("sale_execution_id");

-- CreateIndex
CREATE UNIQUE INDEX "sale_gma_guides_sale_execution_id_key" ON "sale_gma_guides"("sale_execution_id");

-- CreateIndex
CREATE INDEX "sale_execution_lines_sale_execution_id_idx" ON "sale_execution_lines"("sale_execution_id");

-- CreateIndex
CREATE INDEX "sale_execution_lines_batch_id_idx" ON "sale_execution_lines"("batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "sale_settlements_sale_execution_id_key" ON "sale_settlements"("sale_execution_id");

-- CreateIndex
CREATE INDEX "sale_payment_installments_sale_execution_id_idx" ON "sale_payment_installments"("sale_execution_id");

-- CreateIndex
CREATE INDEX "sale_payment_records_sale_execution_id_idx" ON "sale_payment_records"("sale_execution_id");

-- CreateIndex
CREATE INDEX "sale_payment_records_installment_id_idx" ON "sale_payment_records"("installment_id");

-- CreateIndex
CREATE UNIQUE INDEX "batch_cost_snapshots_sale_execution_line_id_key" ON "batch_cost_snapshots"("sale_execution_line_id");

-- CreateIndex
CREATE INDEX "batch_cost_snapshots_farm_id_idx" ON "batch_cost_snapshots"("farm_id");

-- CreateIndex
CREATE INDEX "batch_cost_snapshots_batch_id_idx" ON "batch_cost_snapshots"("batch_id");

-- CreateIndex
CREATE INDEX "suppliers_farm_id_idx" ON "suppliers"("farm_id");

-- CreateIndex
CREATE INDEX "suppliers_farm_id_is_active_idx" ON "suppliers"("farm_id", "is_active");

-- CreateIndex
CREATE INDEX "purchases_farm_id_idx" ON "purchases"("farm_id");

-- CreateIndex
CREATE INDEX "purchases_farm_id_status_idx" ON "purchases"("farm_id", "status");

-- CreateIndex
CREATE INDEX "purchases_farm_id_purchased_at_idx" ON "purchases"("farm_id", "purchased_at");

-- CreateIndex
CREATE INDEX "purchases_supplier_id_idx" ON "purchases"("supplier_id");

-- CreateIndex
CREATE INDEX "purchase_lines_purchase_id_idx" ON "purchase_lines"("purchase_id");

-- CreateIndex
CREATE INDEX "purchase_lines_item_id_idx" ON "purchase_lines"("item_id");

-- CreateIndex
CREATE INDEX "payable_installments_farm_id_idx" ON "payable_installments"("farm_id");

-- CreateIndex
CREATE INDEX "payable_installments_purchase_id_idx" ON "payable_installments"("purchase_id");

-- CreateIndex
CREATE INDEX "payable_installments_farm_id_status_idx" ON "payable_installments"("farm_id", "status");

-- CreateIndex
CREATE INDEX "purchase_payments_farm_id_idx" ON "purchase_payments"("farm_id");

-- CreateIndex
CREATE INDEX "purchase_payments_purchase_id_idx" ON "purchase_payments"("purchase_id");

-- CreateIndex
CREATE INDEX "purchase_payments_installment_id_idx" ON "purchase_payments"("installment_id");

-- CreateIndex
CREATE INDEX "expenses_farm_id_idx" ON "expenses"("farm_id");

-- CreateIndex
CREATE INDEX "expenses_farm_id_incurred_at_idx" ON "expenses"("farm_id", "incurred_at");

-- CreateIndex
CREATE INDEX "expenses_farm_id_type_idx" ON "expenses"("farm_id", "type");

-- CreateIndex
CREATE INDEX "expenses_batch_id_idx" ON "expenses"("batch_id");

-- CreateIndex
CREATE INDEX "cash_accounts_farm_id_idx" ON "cash_accounts"("farm_id");

-- CreateIndex
CREATE INDEX "cash_movements_farm_id_idx" ON "cash_movements"("farm_id");

-- CreateIndex
CREATE INDEX "cash_movements_farm_id_occurred_at_idx" ON "cash_movements"("farm_id", "occurred_at");

-- CreateIndex
CREATE INDEX "cash_movements_cash_account_id_idx" ON "cash_movements"("cash_account_id");

-- CreateIndex
CREATE INDEX "farm_tasks_farm_id_idx" ON "farm_tasks"("farm_id");

-- CreateIndex
CREATE INDEX "farm_tasks_farm_id_status_idx" ON "farm_tasks"("farm_id", "status");

-- CreateIndex
CREATE INDEX "farm_tasks_assigned_to_id_idx" ON "farm_tasks"("assigned_to_id");

-- CreateIndex
CREATE INDEX "farm_tasks_assigned_to_id_status_idx" ON "farm_tasks"("assigned_to_id", "status");

-- CreateIndex
CREATE INDEX "farm_tasks_farm_id_due_date_idx" ON "farm_tasks"("farm_id", "due_date");

-- CreateIndex
CREATE UNIQUE INDEX "device_tokens_token_key" ON "device_tokens"("token");

-- CreateIndex
CREATE INDEX "device_tokens_user_id_idx" ON "device_tokens"("user_id");

-- CreateIndex
CREATE INDEX "notification_logs_farm_id_idx" ON "notification_logs"("farm_id");

-- CreateIndex
CREATE INDEX "notification_logs_user_id_idx" ON "notification_logs"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "plans_code_key" ON "plans"("code");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_farm_id_key" ON "subscriptions"("farm_id");

-- CreateIndex
CREATE INDEX "subscriptions_status_idx" ON "subscriptions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_invoices_number_key" ON "subscription_invoices"("number");

-- CreateIndex
CREATE INDEX "subscription_invoices_subscription_id_idx" ON "subscription_invoices"("subscription_id");

-- CreateIndex
CREATE INDEX "subscription_invoices_status_idx" ON "subscription_invoices"("status");

-- CreateIndex
CREATE INDEX "health_protocols_farm_id_idx" ON "health_protocols"("farm_id");

-- CreateIndex
CREATE INDEX "service_groups_farm_id_idx" ON "service_groups"("farm_id");

-- CreateIndex
CREATE UNIQUE INDEX "service_groups_farm_id_code_key" ON "service_groups"("farm_id", "code");

-- CreateIndex
CREATE INDEX "foster_transfers_farm_id_idx" ON "foster_transfers"("farm_id");

-- CreateIndex
CREATE INDEX "foster_transfers_from_cycle_id_idx" ON "foster_transfers"("from_cycle_id");

-- CreateIndex
CREATE INDEX "foster_transfers_to_cycle_id_idx" ON "foster_transfers"("to_cycle_id");

-- CreateIndex
CREATE INDEX "demo_requests_status_created_at_idx" ON "demo_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "idempotency_keys_created_at_idx" ON "idempotency_keys"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_user_id_method_key_key" ON "idempotency_keys"("user_id", "method", "key");

-- CreateIndex
CREATE INDEX "cycle_services_cycle_id_idx" ON "cycle_services"("cycle_id");

-- CreateIndex
CREATE INDEX "cycle_services_farm_id_service_date_idx" ON "cycle_services"("farm_id", "service_date");

-- CreateIndex
CREATE UNIQUE INDEX "animal_sales_animal_id_key" ON "animal_sales"("animal_id");

-- CreateIndex
CREATE INDEX "animal_sales_farm_id_sold_at_idx" ON "animal_sales"("farm_id", "sold_at");

-- CreateIndex
CREATE INDEX "sales_invoices_farm_id_issued_at_idx" ON "sales_invoices"("farm_id", "issued_at");

-- CreateIndex
CREATE INDEX "sales_invoices_sale_execution_id_idx" ON "sales_invoices"("sale_execution_id");

-- CreateIndex
CREATE UNIQUE INDEX "accounting_periods_farm_id_year_month_key" ON "accounting_periods"("farm_id", "year", "month");

-- AddForeignKey
ALTER TABLE "environments" ADD CONSTRAINT "environments_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "barns" ADD CONSTRAINT "barns_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "barns" ADD CONSTRAINT "barns_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pens" ADD CONSTRAINT "pens_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pens" ADD CONSTRAINT "pens_barn_id_fkey" FOREIGN KEY ("barn_id") REFERENCES "barns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animals" ADD CONSTRAINT "animals_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animals" ADD CONSTRAINT "animals_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animals" ADD CONSTRAINT "animals_sire_id_fkey" FOREIGN KEY ("sire_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animals" ADD CONSTRAINT "animals_dam_id_fkey" FOREIGN KEY ("dam_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_activity_logs" ADD CONSTRAINT "animal_activity_logs_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_activity_logs" ADD CONSTRAINT "animal_activity_logs_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_activity_logs" ADD CONSTRAINT "animal_activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_location_history" ADD CONSTRAINT "animal_location_history_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_location_history" ADD CONSTRAINT "animal_location_history_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_active_farm_id_fkey" FOREIGN KEY ("active_farm_id") REFERENCES "farms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weight_records" ADD CONSTRAINT "weight_records_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weight_records" ADD CONSTRAINT "weight_records_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weight_records" ADD CONSTRAINT "weight_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weight_records" ADD CONSTRAINT "weight_records_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_target_warehouse_id_fkey" FOREIGN KEY ("target_warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "inventory_transfers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_count_id_fkey" FOREIGN KEY ("count_id") REFERENCES "inventory_counts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_responsible_id_fkey" FOREIGN KEY ("responsible_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouse_stocks" ADD CONSTRAINT "warehouse_stocks_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouse_stocks" ADD CONSTRAINT "warehouse_stocks_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouse_stocks" ADD CONSTRAINT "warehouse_stocks_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouse_members" ADD CONSTRAINT "warehouse_members_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouse_members" ADD CONSTRAINT "warehouse_members_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouse_members" ADD CONSTRAINT "warehouse_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_from_warehouse_id_fkey" FOREIGN KEY ("from_warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_to_warehouse_id_fkey" FOREIGN KEY ("to_warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfers" ADD CONSTRAINT "inventory_transfers_received_by_id_fkey" FOREIGN KEY ("received_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfer_lines" ADD CONSTRAINT "inventory_transfer_lines_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "inventory_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_transfer_lines" ADD CONSTRAINT "inventory_transfer_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_counts" ADD CONSTRAINT "inventory_counts_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_counts" ADD CONSTRAINT "inventory_counts_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_counts" ADD CONSTRAINT "inventory_counts_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_counts" ADD CONSTRAINT "inventory_counts_applied_by_id_fkey" FOREIGN KEY ("applied_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_count_lines" ADD CONSTRAINT "inventory_count_lines_count_id_fkey" FOREIGN KEY ("count_id") REFERENCES "inventory_counts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_count_lines" ADD CONSTRAINT "inventory_count_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_memberships" ADD CONSTRAINT "farm_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_memberships" ADD CONSTRAINT "farm_memberships_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_roles" ADD CONSTRAINT "membership_roles_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "farm_memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_roles" ADD CONSTRAINT "membership_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_bags" ADD CONSTRAINT "food_bags_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_bags" ADD CONSTRAINT "food_bags_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_bags" ADD CONSTRAINT "food_bags_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_bag_id_fkey" FOREIGN KEY ("bag_id") REFERENCES "food_bags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_mother_animal_id_fkey" FOREIGN KEY ("mother_animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_source_batch_id_fkey" FOREIGN KEY ("source_batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_weight_records" ADD CONSTRAINT "batch_weight_records_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_weight_records" ADD CONSTRAINT "batch_weight_records_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_weight_records" ADD CONSTRAINT "batch_weight_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_activity_logs" ADD CONSTRAINT "batch_activity_logs_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_activity_logs" ADD CONSTRAINT "batch_activity_logs_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_activity_logs" ADD CONSTRAINT "batch_activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_mother_animal_id_fkey" FOREIGN KEY ("mother_animal_id") REFERENCES "animals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_boar_animal_id_fkey" FOREIGN KEY ("boar_animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_service_group_id_fkey" FOREIGN KEY ("service_group_id") REFERENCES "service_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_cycle_links" ADD CONSTRAINT "batch_cycle_links_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_cycle_links" ADD CONSTRAINT "batch_cycle_links_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_cycle_links" ADD CONSTRAINT "batch_cycle_links_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_destination_customer_id_fkey" FOREIGN KEY ("destination_customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_order_lines" ADD CONSTRAINT "sales_order_lines_sales_order_id_fkey" FOREIGN KEY ("sales_order_id") REFERENCES "sales_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_order_lines" ADD CONSTRAINT "sales_order_lines_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_executions" ADD CONSTRAINT "sale_executions_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_executions" ADD CONSTRAINT "sale_executions_sales_order_id_fkey" FOREIGN KEY ("sales_order_id") REFERENCES "sales_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_executions" ADD CONSTRAINT "sale_executions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_weigh_records" ADD CONSTRAINT "sale_weigh_records_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_gma_guides" ADD CONSTRAINT "sale_gma_guides_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_execution_lines" ADD CONSTRAINT "sale_execution_lines_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_execution_lines" ADD CONSTRAINT "sale_execution_lines_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_settlements" ADD CONSTRAINT "sale_settlements_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_payment_installments" ADD CONSTRAINT "sale_payment_installments_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_payment_records" ADD CONSTRAINT "sale_payment_records_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_payment_records" ADD CONSTRAINT "sale_payment_records_installment_id_fkey" FOREIGN KEY ("installment_id") REFERENCES "sale_payment_installments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_cost_snapshots" ADD CONSTRAINT "batch_cost_snapshots_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_cost_snapshots" ADD CONSTRAINT "batch_cost_snapshots_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch_cost_snapshots" ADD CONSTRAINT "batch_cost_snapshots_sale_execution_line_id_fkey" FOREIGN KEY ("sale_execution_line_id") REFERENCES "sale_execution_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_cash_account_id_fkey" FOREIGN KEY ("cash_account_id") REFERENCES "cash_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payable_installments" ADD CONSTRAINT "payable_installments_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payable_installments" ADD CONSTRAINT "payable_installments_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_payments" ADD CONSTRAINT "purchase_payments_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_payments" ADD CONSTRAINT "purchase_payments_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_payments" ADD CONSTRAINT "purchase_payments_installment_id_fkey" FOREIGN KEY ("installment_id") REFERENCES "payable_installments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_payments" ADD CONSTRAINT "purchase_payments_cash_account_id_fkey" FOREIGN KEY ("cash_account_id") REFERENCES "cash_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_cash_account_id_fkey" FOREIGN KEY ("cash_account_id") REFERENCES "cash_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_accounts" ADD CONSTRAINT "cash_accounts_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_cash_account_id_fkey" FOREIGN KEY ("cash_account_id") REFERENCES "cash_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_expense_id_fkey" FOREIGN KEY ("expense_id") REFERENCES "expenses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_inventory_item_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_logs" ADD CONSTRAINT "notification_logs_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_logs" ADD CONSTRAINT "notification_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_invoices" ADD CONSTRAINT "subscription_invoices_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_protocols" ADD CONSTRAINT "health_protocols_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_groups" ADD CONSTRAINT "service_groups_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "foster_transfers" ADD CONSTRAINT "foster_transfers_from_cycle_id_fkey" FOREIGN KEY ("from_cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "foster_transfers" ADD CONSTRAINT "foster_transfers_to_cycle_id_fkey" FOREIGN KEY ("to_cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_services" ADD CONSTRAINT "cycle_services_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_services" ADD CONSTRAINT "cycle_services_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_services" ADD CONSTRAINT "cycle_services_boar_animal_id_fkey" FOREIGN KEY ("boar_animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_sales" ADD CONSTRAINT "animal_sales_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_sales" ADD CONSTRAINT "animal_sales_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_sales" ADD CONSTRAINT "animal_sales_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_animal_sale_id_fkey" FOREIGN KEY ("animal_sale_id") REFERENCES "animal_sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounting_periods" ADD CONSTRAINT "accounting_periods_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Una madre no puede tener dos ciclos activos a la vez (no expresable en schema.prisma).
CREATE UNIQUE INDEX "reproductive_cycles_one_active_per_mother"
  ON "reproductive_cycles" ("mother_animal_id")
  WHERE "status" IN ('OPEN', 'GESTATING', 'LACTATING');
