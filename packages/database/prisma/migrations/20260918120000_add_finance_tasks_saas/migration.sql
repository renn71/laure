-- Migración idempotente: crea todo lo que falte (ventas, finanzas, tareas, SaaS).

-- Segura sobre bases ya creadas con `prisma db push` o con historial parcial.

CREATE SCHEMA IF NOT EXISTS "public";

DO $$ BEGIN
CREATE TYPE "FarmRole" AS ENUM ('FARM_ADMIN', 'CARETAKER', 'VETERINARIAN', 'SECURITY', 'WAREHOUSE');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "EnvironmentType" AS ENUM ('REPRODUCTION', 'QUARANTINE', 'MATERNITY', 'NURSERY', 'REARING', 'FINISHING', 'OTHER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "AnimalType" AS ENUM ('MOTHER', 'PIGLET', 'BOAR');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "AnimalStatus" AS ENUM ('ALIVE', 'DEAD', 'SOLD', 'DISCARDED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "ObservationType" AS ENUM ('GENERAL', 'DEATH', 'DISEASE', 'BEHAVIOR', 'FEEDING');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "AlertSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "AlertType" AS ENUM ('MORTALITY', 'DISEASE', 'STOCK_LOW', 'PARTO_INMINENTE', 'DESTETE_URGENTE');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "InventoryCategory" AS ENUM ('MEDICINE', 'TOOL', 'FOOD', 'OTHER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "MovementType" AS ENUM ('ENTRY', 'EXIT', 'ANIMAL_TREATMENT', 'BATCH_TREATMENT', 'ADJUSTMENT', 'DISCARD');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "FoodBagStatus" AS ENUM ('SEALED', 'OPEN', 'EMPTY');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "AnimalActivityAction" AS ENUM ('REGISTERED', 'STATUS_CHANGE', 'PEN_MOVE', 'PEN_REMOVED', 'WEIGHT_RECORDED', 'WEIGHT_DELETED', 'FOOD_GIVEN', 'OBSERVATION_ADDED', 'TREATMENT_APPLIED', 'UPDATED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "BatchActivityAction" AS ENUM ('CREATED', 'WEIGHT_RECORDED', 'WEIGHT_DELETED', 'TRANSFERRED', 'TRANSFER_RECEIVED', 'CLOSED', 'SOLD', 'QUANTITY_UPDATED', 'PEN_ASSIGNED', 'FOOD_GIVEN', 'OBSERVATION_ADDED', 'TREATMENT_APPLIED', 'UPDATED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "BatchOrigin" AS ENUM ('WEANING', 'EXTERNAL', 'TRANSFER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "BatchStatus" AS ENUM ('ACTIVE', 'TRANSFERRED', 'SOLD', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "BatchWeightTier" AS ENUM ('HEAVY', 'MEDIUM', 'LIGHT');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "CycleStatus" AS ENUM ('OPEN', 'GESTATING', 'LACTATING', 'WEANED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "ServiceType" AS ENUM ('NATURAL', 'AI');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "CustomerType" AS ENUM ('FRIGORIFICO', 'TRADER', 'DIRECT', 'EXPORT', 'OTHER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "SalesOrderStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'PARTIALLY_DISPATCHED', 'DISPATCHED', 'SETTLED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "SaleExecutionStatus" AS ENUM ('DISPATCHED', 'SETTLED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "SaleSettlementStatus" AS ENUM ('PENDING', 'CONFIRMED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "PaymentTrigger" AS ENUM ('ON_DISPATCH', 'ON_SLAUGHTERHOUSE_WEIGHT', 'ON_DELIVERY', 'CUSTOM');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "PaymentStructure" AS ENUM ('SINGLE', 'INSTALLMENTS');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "PaymentInstallmentStatus" AS ENUM ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "AllocationMode" AS ENUM ('AUTO_FIFO_ENV', 'MANUAL_BATCHES', 'ASSIGN_AT_EXECUTE');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "PricingMode" AS ENUM ('LIVE_WEIGHT', 'CARCASS_WEIGHT', 'PER_HEAD', 'FIXED_TOTAL');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'TRANSFER', 'CHECK', 'DEPOSIT', 'OTHER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "SupplierType" AS ENUM ('FEED', 'MEDICINE', 'GENETICS', 'SERVICES', 'EQUIPMENT', 'TRANSPORT', 'OTHER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "PaymentTerms" AS ENUM ('CASH', 'CREDIT');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "PurchaseStatus" AS ENUM ('DRAFT', 'RECEIVED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "PurchaseCategory" AS ENUM ('FEED', 'MEDICINE', 'GENETICS', 'EQUIPMENT', 'SERVICES', 'OTHER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "ExpenseType" AS ENUM ('PAYROLL', 'UTILITIES', 'TRANSPORT', 'MAINTENANCE', 'TAXES', 'RENT', 'FINANCIAL', 'VETERINARY', 'ADMIN', 'OTHER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "CashAccountType" AS ENUM ('CASH', 'BANK');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "CashDirection" AS ENUM ('IN', 'OUT');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "CashSource" AS ENUM ('SALE_PAYMENT', 'PURCHASE_PAYMENT', 'EXPENSE', 'TRANSFER_IN', 'TRANSFER_OUT', 'ADJUSTMENT', 'OTHER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "PayableStatus" AS ENUM ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "TaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'DONE', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "TaskType" AS ENUM ('FEEDING', 'VACCINATION', 'WEIGHING', 'CLEANING', 'MOVE', 'INSEMINATION', 'WEANING', 'MAINTENANCE', 'OTHER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "DevicePlatform" AS ENUM ('IOS', 'ANDROID', 'WEB');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "PlanInterval" AS ENUM ('MONTHLY', 'YEARLY');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIALING', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
CREATE TYPE "SubscriptionInvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PAID', 'OVERDUE', 'VOID');
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS "farms" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT '',
    "country" TEXT NOT NULL DEFAULT 'BO',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farms_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "environments" (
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

CREATE TABLE IF NOT EXISTS "barns" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "environment_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "rows" INTEGER NOT NULL,
    "cols" INTEGER NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "barns_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "pens" (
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

CREATE TABLE IF NOT EXISTS "animals" (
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
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "animals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "animal_activity_logs" (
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

CREATE TABLE IF NOT EXISTS "animal_location_history" (
    "id" TEXT NOT NULL,
    "animal_id" TEXT NOT NULL,
    "pen_id" TEXT NOT NULL,
    "entered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exited_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "animal_location_history_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "platform_level" TEXT,
    "active_farm_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "observations" (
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

CREATE TABLE IF NOT EXISTS "alerts" (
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

CREATE TABLE IF NOT EXISTS "weight_records" (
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

CREATE TABLE IF NOT EXISTS "inventory_items" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "InventoryCategory" NOT NULL,
    "unit" TEXT NOT NULL,
    "stock" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "min_stock" DOUBLE PRECISION,
    "notes" TEXT,
    "specs" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "inventory_movements" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "animal_id" TEXT,
    "batch_id" TEXT,
    "user_id" TEXT,
    "cycle_id" TEXT,
    "type" "MovementType" NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit_cost_bob" DOUBLE PRECISION,
    "notes" TEXT,
    "diagnosis" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "farm_memberships" (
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

CREATE TABLE IF NOT EXISTS "food_bags" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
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

CREATE TABLE IF NOT EXISTS "food_consumptions" (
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

CREATE TABLE IF NOT EXISTS "animal_batches" (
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
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "animal_batches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "batch_weight_records" (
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

CREATE TABLE IF NOT EXISTS "batch_activity_logs" (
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

CREATE TABLE IF NOT EXISTS "reproductive_cycles" (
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
    "weaning_date" TIMESTAMP(3),
    "weaned_count" INTEGER,
    "avg_weaning_weight_kg" DOUBLE PRECISION,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reproductive_cycles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "batch_cycle_links" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "cycle_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_cycle_links_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "customers" (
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
    "credit_limit_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "credit_term_days" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "sales_orders" (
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
    "price_per_kg_bob" DOUBLE PRECISION,
    "price_per_head_bob" DOUBLE PRECISION,
    "planned_total_amount_bob" DOUBLE PRECISION,
    "planned_head_count" INTEGER NOT NULL,
    "planned_avg_weight_kg" DOUBLE PRECISION,
    "planned_date" TIMESTAMP(3),
    "payment_trigger" "PaymentTrigger" NOT NULL DEFAULT 'ON_SLAUGHTERHOUSE_WEIGHT',
    "payment_structure" "PaymentStructure" NOT NULL DEFAULT 'SINGLE',
    "installment_count" INTEGER,
    "installment_plan_notes" TEXT,
    "market_reference_price_bob" DOUBLE PRECISION,
    "negotiation_notes" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_orders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "sales_order_lines" (
    "id" TEXT NOT NULL,
    "sales_order_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "planned_head_count" INTEGER NOT NULL,
    "price_per_kg_bob" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_order_lines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "sale_executions" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "sales_order_id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "status" "SaleExecutionStatus" NOT NULL DEFAULT 'DISPATCHED',
    "executed_at" TIMESTAMP(3) NOT NULL,
    "pricing_mode" "PricingMode" NOT NULL,
    "price_per_kg_bob" DOUBLE PRECISION,
    "price_per_head_bob" DOUBLE PRECISION,
    "farm_head_count" INTEGER NOT NULL,
    "farm_total_weight_kg" DOUBLE PRECISION NOT NULL,
    "farm_avg_weight_kg" DOUBLE PRECISION NOT NULL,
    "shrink_pct" DOUBLE PRECISION NOT NULL DEFAULT 5,
    "farm_net_weight_kg" DOUBLE PRECISION NOT NULL,
    "estimated_amount_bob" DOUBLE PRECISION NOT NULL,
    "transfer_form_ref" TEXT,
    "price_adjustment_reason" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_executions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "sale_weigh_records" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "sequence_number" INTEGER NOT NULL,
    "weight_kg" DOUBLE PRECISION NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_weigh_records_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "sale_gma_guides" (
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

CREATE TABLE IF NOT EXISTS "sale_execution_lines" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "head_count" INTEGER NOT NULL,
    "gross_weight_kg" DOUBLE PRECISION,
    "net_weight_kg" DOUBLE PRECISION,
    "amount_bob" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "sale_execution_lines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "sale_settlements" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "status" "SaleSettlementStatus" NOT NULL DEFAULT 'PENDING',
    "settled_at" TIMESTAMP(3) NOT NULL,
    "slaughterhouse_gross_weight_kg" DOUBLE PRECISION NOT NULL,
    "shrink_pct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "slaughterhouse_net_weight_kg" DOUBLE PRECISION NOT NULL,
    "official_price_per_kg_bob" DOUBLE PRECISION,
    "final_amount_bob" DOUBLE PRECISION NOT NULL,
    "weight_difference_kg" DOUBLE PRECISION,
    "settlement_notes" TEXT,
    "verified_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_settlements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "sale_payment_installments" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "installment_number" INTEGER NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "amount_bob" DOUBLE PRECISION NOT NULL,
    "paid_amount_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "PaymentInstallmentStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" TIMESTAMP(3),
    "payment_method" "PaymentMethod",
    "payment_reference" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_payment_installments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "sale_payment_records" (
    "id" TEXT NOT NULL,
    "sale_execution_id" TEXT NOT NULL,
    "installment_id" TEXT,
    "amount_bob" DOUBLE PRECISION NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL,
    "payment_reference" TEXT,
    "paid_at" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_payment_records_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "batch_cost_snapshots" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "sale_execution_line_id" TEXT NOT NULL,
    "food_cost_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "medicine_cost_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "food_kg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "medicine_units" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "revenue_bob" DOUBLE PRECISION NOT NULL,
    "margin_bob" DOUBLE PRECISION NOT NULL,
    "margin_per_head_bob" DOUBLE PRECISION,
    "margin_per_kg_bob" DOUBLE PRECISION,
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_cost_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "suppliers" (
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

CREATE TABLE IF NOT EXISTS "purchases" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "cash_account_id" TEXT,
    "category" "PurchaseCategory" NOT NULL,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'DRAFT',
    "document_number" TEXT,
    "invoice_number" TEXT,
    "purchased_at" TIMESTAMP(3) NOT NULL,
    "terms" "PaymentTerms" NOT NULL DEFAULT 'CASH',
    "credit_days" INTEGER NOT NULL DEFAULT 0,
    "installment_count" INTEGER NOT NULL DEFAULT 1,
    "subtotal_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "discount_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tax_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "total_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paid_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "applies_to_stock" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchases_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "purchase_lines" (
    "id" TEXT NOT NULL,
    "purchase_id" TEXT NOT NULL,
    "item_id" TEXT,
    "description" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'u',
    "unit_cost_bob" DOUBLE PRECISION NOT NULL,
    "total_bob" DOUBLE PRECISION NOT NULL,
    "bag_weight_kg" DOUBLE PRECISION,

    CONSTRAINT "purchase_lines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "payable_installments" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "purchase_id" TEXT NOT NULL,
    "installment_number" INTEGER NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "amount_bob" DOUBLE PRECISION NOT NULL,
    "paid_amount_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "PayableStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payable_installments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "purchase_payments" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "purchase_id" TEXT NOT NULL,
    "installment_id" TEXT,
    "cash_account_id" TEXT,
    "amount_bob" DOUBLE PRECISION NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL,
    "payment_reference" TEXT,
    "paid_at" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchase_payments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "expenses" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "supplier_id" TEXT,
    "cash_account_id" TEXT,
    "batch_id" TEXT,
    "type" "ExpenseType" NOT NULL,
    "concept" TEXT NOT NULL,
    "amount_bob" DOUBLE PRECISION NOT NULL,
    "incurred_at" TIMESTAMP(3) NOT NULL,
    "terms" "PaymentTerms" NOT NULL DEFAULT 'CASH',
    "is_paid" BOOLEAN NOT NULL DEFAULT true,
    "due_date" TIMESTAMP(3),
    "paid_at" TIMESTAMP(3),
    "payment_method" "PaymentMethod",
    "document_ref" TEXT,
    "notes" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "cash_accounts" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "CashAccountType" NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'BOB',
    "bank_name" TEXT,
    "account_number" TEXT,
    "opening_balance_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "balance_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "cash_movements" (
    "id" TEXT NOT NULL,
    "farm_id" TEXT NOT NULL,
    "cash_account_id" TEXT NOT NULL,
    "direction" "CashDirection" NOT NULL,
    "source" "CashSource" NOT NULL,
    "amount_bob" DOUBLE PRECISION NOT NULL,
    "balance_after_bob" DOUBLE PRECISION NOT NULL,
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

CREATE TABLE IF NOT EXISTS "farm_tasks" (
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
    "completed_at" TIMESTAMP(3),
    "completion_notes" TEXT,
    "recurrence_days" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farm_tasks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "device_tokens" (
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

CREATE TABLE IF NOT EXISTS "notification_logs" (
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

CREATE TABLE IF NOT EXISTS "plans" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price_bob" DOUBLE PRECISION NOT NULL,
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

CREATE TABLE IF NOT EXISTS "subscriptions" (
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
    "price_bob" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "subscription_invoices" (
    "id" TEXT NOT NULL,
    "subscription_id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "status" "SubscriptionInvoiceStatus" NOT NULL DEFAULT 'ISSUED',
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,
    "amount_bob" DOUBLE PRECISION NOT NULL,
    "paid_amount_bob" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paid_at" TIMESTAMP(3),
    "payment_method" "PaymentMethod",
    "payment_reference" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscription_invoices_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "environments_farm_id_idx" ON "environments"("farm_id");

CREATE UNIQUE INDEX IF NOT EXISTS "environments_farm_id_code_key" ON "environments"("farm_id", "code");

CREATE INDEX IF NOT EXISTS "barns_farm_id_idx" ON "barns"("farm_id");

CREATE INDEX IF NOT EXISTS "barns_environment_id_idx" ON "barns"("environment_id");

CREATE UNIQUE INDEX IF NOT EXISTS "barns_farm_id_code_key" ON "barns"("farm_id", "code");

CREATE UNIQUE INDEX IF NOT EXISTS "pens_code_key" ON "pens"("code");

CREATE INDEX IF NOT EXISTS "pens_farm_id_idx" ON "pens"("farm_id");

CREATE INDEX IF NOT EXISTS "pens_barn_id_idx" ON "pens"("barn_id");

CREATE UNIQUE INDEX IF NOT EXISTS "pens_barn_id_row_col_key" ON "pens"("barn_id", "row", "col");

CREATE INDEX IF NOT EXISTS "animals_farm_id_idx" ON "animals"("farm_id");

CREATE INDEX IF NOT EXISTS "animals_pen_id_idx" ON "animals"("pen_id");

CREATE INDEX IF NOT EXISTS "animals_farm_id_status_idx" ON "animals"("farm_id", "status");

CREATE INDEX IF NOT EXISTS "animals_farm_id_type_idx" ON "animals"("farm_id", "type");

CREATE UNIQUE INDEX IF NOT EXISTS "animals_farm_id_ear_tag_key" ON "animals"("farm_id", "ear_tag");

CREATE INDEX IF NOT EXISTS "animal_activity_logs_animal_id_idx" ON "animal_activity_logs"("animal_id");

CREATE INDEX IF NOT EXISTS "animal_activity_logs_farm_id_idx" ON "animal_activity_logs"("farm_id");

CREATE INDEX IF NOT EXISTS "animal_activity_logs_animal_id_recorded_at_idx" ON "animal_activity_logs"("animal_id", "recorded_at");

CREATE INDEX IF NOT EXISTS "animal_location_history_animal_id_idx" ON "animal_location_history"("animal_id");

CREATE INDEX IF NOT EXISTS "animal_location_history_pen_id_idx" ON "animal_location_history"("pen_id");

CREATE INDEX IF NOT EXISTS "animal_location_history_animal_id_exited_at_idx" ON "animal_location_history"("animal_id", "exited_at");

CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users"("email");

CREATE INDEX IF NOT EXISTS "users_email_idx" ON "users"("email");

CREATE INDEX IF NOT EXISTS "observations_farm_id_idx" ON "observations"("farm_id");

CREATE INDEX IF NOT EXISTS "observations_animal_id_idx" ON "observations"("animal_id");

CREATE INDEX IF NOT EXISTS "observations_pen_id_idx" ON "observations"("pen_id");

CREATE INDEX IF NOT EXISTS "observations_cycle_id_idx" ON "observations"("cycle_id");

CREATE INDEX IF NOT EXISTS "observations_farm_id_recorded_at_idx" ON "observations"("farm_id", "recorded_at");

CREATE INDEX IF NOT EXISTS "alerts_farm_id_idx" ON "alerts"("farm_id");

CREATE INDEX IF NOT EXISTS "alerts_farm_id_is_read_idx" ON "alerts"("farm_id", "is_read");

CREATE INDEX IF NOT EXISTS "weight_records_animal_id_idx" ON "weight_records"("animal_id");

CREATE INDEX IF NOT EXISTS "weight_records_farm_id_idx" ON "weight_records"("farm_id");

CREATE INDEX IF NOT EXISTS "weight_records_cycle_id_idx" ON "weight_records"("cycle_id");

CREATE INDEX IF NOT EXISTS "weight_records_animal_id_recorded_at_idx" ON "weight_records"("animal_id", "recorded_at");

CREATE INDEX IF NOT EXISTS "inventory_items_farm_id_idx" ON "inventory_items"("farm_id");

CREATE INDEX IF NOT EXISTS "inventory_items_farm_id_category_idx" ON "inventory_items"("farm_id", "category");

CREATE INDEX IF NOT EXISTS "inventory_movements_farm_id_idx" ON "inventory_movements"("farm_id");

CREATE INDEX IF NOT EXISTS "inventory_movements_item_id_idx" ON "inventory_movements"("item_id");

CREATE INDEX IF NOT EXISTS "inventory_movements_animal_id_idx" ON "inventory_movements"("animal_id");

CREATE INDEX IF NOT EXISTS "inventory_movements_batch_id_idx" ON "inventory_movements"("batch_id");

CREATE INDEX IF NOT EXISTS "inventory_movements_cycle_id_idx" ON "inventory_movements"("cycle_id");

CREATE INDEX IF NOT EXISTS "farm_memberships_farm_id_idx" ON "farm_memberships"("farm_id");

CREATE INDEX IF NOT EXISTS "farm_memberships_user_id_idx" ON "farm_memberships"("user_id");

CREATE UNIQUE INDEX IF NOT EXISTS "farm_memberships_user_id_farm_id_key" ON "farm_memberships"("user_id", "farm_id");

CREATE INDEX IF NOT EXISTS "food_bags_farm_id_idx" ON "food_bags"("farm_id");

CREATE INDEX IF NOT EXISTS "food_bags_item_id_idx" ON "food_bags"("item_id");

CREATE INDEX IF NOT EXISTS "food_consumptions_farm_id_idx" ON "food_consumptions"("farm_id");

CREATE INDEX IF NOT EXISTS "food_consumptions_bag_id_idx" ON "food_consumptions"("bag_id");

CREATE INDEX IF NOT EXISTS "food_consumptions_pen_id_idx" ON "food_consumptions"("pen_id");

CREATE INDEX IF NOT EXISTS "food_consumptions_batch_id_idx" ON "food_consumptions"("batch_id");

CREATE INDEX IF NOT EXISTS "food_consumptions_cycle_id_idx" ON "food_consumptions"("cycle_id");

CREATE INDEX IF NOT EXISTS "food_consumptions_farm_id_recorded_at_idx" ON "food_consumptions"("farm_id", "recorded_at");

CREATE INDEX IF NOT EXISTS "animal_batches_farm_id_idx" ON "animal_batches"("farm_id");

CREATE INDEX IF NOT EXISTS "animal_batches_farm_id_status_idx" ON "animal_batches"("farm_id", "status");

CREATE INDEX IF NOT EXISTS "animal_batches_environment_id_idx" ON "animal_batches"("environment_id");

CREATE INDEX IF NOT EXISTS "animal_batches_pen_id_idx" ON "animal_batches"("pen_id");

CREATE INDEX IF NOT EXISTS "animal_batches_cycle_id_idx" ON "animal_batches"("cycle_id");

CREATE UNIQUE INDEX IF NOT EXISTS "animal_batches_farm_id_code_key" ON "animal_batches"("farm_id", "code");

CREATE INDEX IF NOT EXISTS "batch_weight_records_batch_id_idx" ON "batch_weight_records"("batch_id");

CREATE INDEX IF NOT EXISTS "batch_weight_records_farm_id_idx" ON "batch_weight_records"("farm_id");

CREATE INDEX IF NOT EXISTS "batch_weight_records_batch_id_recorded_at_idx" ON "batch_weight_records"("batch_id", "recorded_at");

CREATE INDEX IF NOT EXISTS "batch_activity_logs_batch_id_idx" ON "batch_activity_logs"("batch_id");

CREATE INDEX IF NOT EXISTS "batch_activity_logs_farm_id_idx" ON "batch_activity_logs"("farm_id");

CREATE INDEX IF NOT EXISTS "batch_activity_logs_batch_id_recorded_at_idx" ON "batch_activity_logs"("batch_id", "recorded_at");

CREATE INDEX IF NOT EXISTS "reproductive_cycles_farm_id_idx" ON "reproductive_cycles"("farm_id");

CREATE INDEX IF NOT EXISTS "reproductive_cycles_mother_animal_id_idx" ON "reproductive_cycles"("mother_animal_id");

CREATE INDEX IF NOT EXISTS "reproductive_cycles_farm_id_status_idx" ON "reproductive_cycles"("farm_id", "status");

CREATE UNIQUE INDEX IF NOT EXISTS "reproductive_cycles_mother_animal_id_cycle_number_key" ON "reproductive_cycles"("mother_animal_id", "cycle_number");

CREATE INDEX IF NOT EXISTS "batch_cycle_links_farm_id_idx" ON "batch_cycle_links"("farm_id");

CREATE INDEX IF NOT EXISTS "batch_cycle_links_batch_id_idx" ON "batch_cycle_links"("batch_id");

CREATE INDEX IF NOT EXISTS "batch_cycle_links_cycle_id_idx" ON "batch_cycle_links"("cycle_id");

CREATE UNIQUE INDEX IF NOT EXISTS "batch_cycle_links_batch_id_cycle_id_key" ON "batch_cycle_links"("batch_id", "cycle_id");

CREATE INDEX IF NOT EXISTS "customers_farm_id_idx" ON "customers"("farm_id");

CREATE INDEX IF NOT EXISTS "customers_farm_id_is_active_idx" ON "customers"("farm_id", "is_active");

CREATE INDEX IF NOT EXISTS "sales_orders_farm_id_idx" ON "sales_orders"("farm_id");

CREATE INDEX IF NOT EXISTS "sales_orders_farm_id_status_idx" ON "sales_orders"("farm_id", "status");

CREATE INDEX IF NOT EXISTS "sales_orders_customer_id_idx" ON "sales_orders"("customer_id");

CREATE INDEX IF NOT EXISTS "sales_order_lines_sales_order_id_idx" ON "sales_order_lines"("sales_order_id");

CREATE INDEX IF NOT EXISTS "sales_order_lines_batch_id_idx" ON "sales_order_lines"("batch_id");

CREATE INDEX IF NOT EXISTS "sale_executions_farm_id_idx" ON "sale_executions"("farm_id");

CREATE INDEX IF NOT EXISTS "sale_executions_sales_order_id_idx" ON "sale_executions"("sales_order_id");

CREATE INDEX IF NOT EXISTS "sale_executions_customer_id_idx" ON "sale_executions"("customer_id");

CREATE INDEX IF NOT EXISTS "sale_weigh_records_sale_execution_id_idx" ON "sale_weigh_records"("sale_execution_id");

CREATE UNIQUE INDEX IF NOT EXISTS "sale_gma_guides_sale_execution_id_key" ON "sale_gma_guides"("sale_execution_id");

CREATE INDEX IF NOT EXISTS "sale_execution_lines_sale_execution_id_idx" ON "sale_execution_lines"("sale_execution_id");

CREATE INDEX IF NOT EXISTS "sale_execution_lines_batch_id_idx" ON "sale_execution_lines"("batch_id");

CREATE UNIQUE INDEX IF NOT EXISTS "sale_settlements_sale_execution_id_key" ON "sale_settlements"("sale_execution_id");

CREATE INDEX IF NOT EXISTS "sale_payment_installments_sale_execution_id_idx" ON "sale_payment_installments"("sale_execution_id");

CREATE INDEX IF NOT EXISTS "sale_payment_records_sale_execution_id_idx" ON "sale_payment_records"("sale_execution_id");

CREATE INDEX IF NOT EXISTS "sale_payment_records_installment_id_idx" ON "sale_payment_records"("installment_id");

CREATE UNIQUE INDEX IF NOT EXISTS "batch_cost_snapshots_sale_execution_line_id_key" ON "batch_cost_snapshots"("sale_execution_line_id");

CREATE INDEX IF NOT EXISTS "batch_cost_snapshots_farm_id_idx" ON "batch_cost_snapshots"("farm_id");

CREATE INDEX IF NOT EXISTS "batch_cost_snapshots_batch_id_idx" ON "batch_cost_snapshots"("batch_id");

CREATE INDEX IF NOT EXISTS "suppliers_farm_id_idx" ON "suppliers"("farm_id");

CREATE INDEX IF NOT EXISTS "suppliers_farm_id_is_active_idx" ON "suppliers"("farm_id", "is_active");

CREATE INDEX IF NOT EXISTS "purchases_farm_id_idx" ON "purchases"("farm_id");

CREATE INDEX IF NOT EXISTS "purchases_farm_id_status_idx" ON "purchases"("farm_id", "status");

CREATE INDEX IF NOT EXISTS "purchases_farm_id_purchased_at_idx" ON "purchases"("farm_id", "purchased_at");

CREATE INDEX IF NOT EXISTS "purchases_supplier_id_idx" ON "purchases"("supplier_id");

CREATE INDEX IF NOT EXISTS "purchase_lines_purchase_id_idx" ON "purchase_lines"("purchase_id");

CREATE INDEX IF NOT EXISTS "purchase_lines_item_id_idx" ON "purchase_lines"("item_id");

CREATE INDEX IF NOT EXISTS "payable_installments_farm_id_idx" ON "payable_installments"("farm_id");

CREATE INDEX IF NOT EXISTS "payable_installments_purchase_id_idx" ON "payable_installments"("purchase_id");

CREATE INDEX IF NOT EXISTS "payable_installments_farm_id_status_idx" ON "payable_installments"("farm_id", "status");

CREATE INDEX IF NOT EXISTS "purchase_payments_farm_id_idx" ON "purchase_payments"("farm_id");

CREATE INDEX IF NOT EXISTS "purchase_payments_purchase_id_idx" ON "purchase_payments"("purchase_id");

CREATE INDEX IF NOT EXISTS "purchase_payments_installment_id_idx" ON "purchase_payments"("installment_id");

CREATE INDEX IF NOT EXISTS "expenses_farm_id_idx" ON "expenses"("farm_id");

CREATE INDEX IF NOT EXISTS "expenses_farm_id_incurred_at_idx" ON "expenses"("farm_id", "incurred_at");

CREATE INDEX IF NOT EXISTS "expenses_farm_id_type_idx" ON "expenses"("farm_id", "type");

CREATE INDEX IF NOT EXISTS "expenses_batch_id_idx" ON "expenses"("batch_id");

CREATE INDEX IF NOT EXISTS "cash_accounts_farm_id_idx" ON "cash_accounts"("farm_id");

CREATE INDEX IF NOT EXISTS "cash_movements_farm_id_idx" ON "cash_movements"("farm_id");

CREATE INDEX IF NOT EXISTS "cash_movements_farm_id_occurred_at_idx" ON "cash_movements"("farm_id", "occurred_at");

CREATE INDEX IF NOT EXISTS "cash_movements_cash_account_id_idx" ON "cash_movements"("cash_account_id");

CREATE INDEX IF NOT EXISTS "farm_tasks_farm_id_idx" ON "farm_tasks"("farm_id");

CREATE INDEX IF NOT EXISTS "farm_tasks_farm_id_status_idx" ON "farm_tasks"("farm_id", "status");

CREATE INDEX IF NOT EXISTS "farm_tasks_assigned_to_id_idx" ON "farm_tasks"("assigned_to_id");

CREATE UNIQUE INDEX IF NOT EXISTS "device_tokens_token_key" ON "device_tokens"("token");

CREATE INDEX IF NOT EXISTS "device_tokens_user_id_idx" ON "device_tokens"("user_id");

CREATE INDEX IF NOT EXISTS "notification_logs_farm_id_idx" ON "notification_logs"("farm_id");

CREATE INDEX IF NOT EXISTS "notification_logs_user_id_idx" ON "notification_logs"("user_id");

CREATE UNIQUE INDEX IF NOT EXISTS "plans_code_key" ON "plans"("code");

CREATE UNIQUE INDEX IF NOT EXISTS "subscriptions_farm_id_key" ON "subscriptions"("farm_id");

CREATE INDEX IF NOT EXISTS "subscriptions_status_idx" ON "subscriptions"("status");

CREATE UNIQUE INDEX IF NOT EXISTS "subscription_invoices_number_key" ON "subscription_invoices"("number");

CREATE INDEX IF NOT EXISTS "subscription_invoices_subscription_id_idx" ON "subscription_invoices"("subscription_id");

CREATE INDEX IF NOT EXISTS "subscription_invoices_status_idx" ON "subscription_invoices"("status");

DO $$ BEGIN
ALTER TABLE "environments" ADD CONSTRAINT "environments_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "barns" ADD CONSTRAINT "barns_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "barns" ADD CONSTRAINT "barns_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "pens" ADD CONSTRAINT "pens_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "pens" ADD CONSTRAINT "pens_barn_id_fkey" FOREIGN KEY ("barn_id") REFERENCES "barns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animals" ADD CONSTRAINT "animals_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animals" ADD CONSTRAINT "animals_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_activity_logs" ADD CONSTRAINT "animal_activity_logs_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_activity_logs" ADD CONSTRAINT "animal_activity_logs_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_activity_logs" ADD CONSTRAINT "animal_activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_location_history" ADD CONSTRAINT "animal_location_history_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_location_history" ADD CONSTRAINT "animal_location_history_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "users" ADD CONSTRAINT "users_active_farm_id_fkey" FOREIGN KEY ("active_farm_id") REFERENCES "farms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "observations" ADD CONSTRAINT "observations_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "observations" ADD CONSTRAINT "observations_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "observations" ADD CONSTRAINT "observations_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "observations" ADD CONSTRAINT "observations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "observations" ADD CONSTRAINT "observations_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "weight_records" ADD CONSTRAINT "weight_records_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "weight_records" ADD CONSTRAINT "weight_records_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "weight_records" ADD CONSTRAINT "weight_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "weight_records" ADD CONSTRAINT "weight_records_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "farm_memberships" ADD CONSTRAINT "farm_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "farm_memberships" ADD CONSTRAINT "farm_memberships_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "food_bags" ADD CONSTRAINT "food_bags_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "food_bags" ADD CONSTRAINT "food_bags_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_bag_id_fkey" FOREIGN KEY ("bag_id") REFERENCES "food_bags"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "food_consumptions" ADD CONSTRAINT "food_consumptions_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_mother_animal_id_fkey" FOREIGN KEY ("mother_animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "animal_batches" ADD CONSTRAINT "animal_batches_source_batch_id_fkey" FOREIGN KEY ("source_batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_weight_records" ADD CONSTRAINT "batch_weight_records_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_weight_records" ADD CONSTRAINT "batch_weight_records_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_weight_records" ADD CONSTRAINT "batch_weight_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_activity_logs" ADD CONSTRAINT "batch_activity_logs_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_activity_logs" ADD CONSTRAINT "batch_activity_logs_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_activity_logs" ADD CONSTRAINT "batch_activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_mother_animal_id_fkey" FOREIGN KEY ("mother_animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "reproductive_cycles" ADD CONSTRAINT "reproductive_cycles_boar_animal_id_fkey" FOREIGN KEY ("boar_animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_cycle_links" ADD CONSTRAINT "batch_cycle_links_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_cycle_links" ADD CONSTRAINT "batch_cycle_links_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_cycle_links" ADD CONSTRAINT "batch_cycle_links_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "reproductive_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "customers" ADD CONSTRAINT "customers_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_destination_customer_id_fkey" FOREIGN KEY ("destination_customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_environment_id_fkey" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sales_order_lines" ADD CONSTRAINT "sales_order_lines_sales_order_id_fkey" FOREIGN KEY ("sales_order_id") REFERENCES "sales_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sales_order_lines" ADD CONSTRAINT "sales_order_lines_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_executions" ADD CONSTRAINT "sale_executions_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_executions" ADD CONSTRAINT "sale_executions_sales_order_id_fkey" FOREIGN KEY ("sales_order_id") REFERENCES "sales_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_executions" ADD CONSTRAINT "sale_executions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_weigh_records" ADD CONSTRAINT "sale_weigh_records_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_gma_guides" ADD CONSTRAINT "sale_gma_guides_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_execution_lines" ADD CONSTRAINT "sale_execution_lines_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_execution_lines" ADD CONSTRAINT "sale_execution_lines_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_settlements" ADD CONSTRAINT "sale_settlements_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_payment_installments" ADD CONSTRAINT "sale_payment_installments_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_payment_records" ADD CONSTRAINT "sale_payment_records_sale_execution_id_fkey" FOREIGN KEY ("sale_execution_id") REFERENCES "sale_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "sale_payment_records" ADD CONSTRAINT "sale_payment_records_installment_id_fkey" FOREIGN KEY ("installment_id") REFERENCES "sale_payment_installments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_cost_snapshots" ADD CONSTRAINT "batch_cost_snapshots_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_cost_snapshots" ADD CONSTRAINT "batch_cost_snapshots_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "batch_cost_snapshots" ADD CONSTRAINT "batch_cost_snapshots_sale_execution_line_id_fkey" FOREIGN KEY ("sale_execution_line_id") REFERENCES "sale_execution_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_cash_account_id_fkey" FOREIGN KEY ("cash_account_id") REFERENCES "cash_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "payable_installments" ADD CONSTRAINT "payable_installments_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "payable_installments" ADD CONSTRAINT "payable_installments_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "purchase_payments" ADD CONSTRAINT "purchase_payments_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "purchase_payments" ADD CONSTRAINT "purchase_payments_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "purchase_payments" ADD CONSTRAINT "purchase_payments_installment_id_fkey" FOREIGN KEY ("installment_id") REFERENCES "payable_installments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "purchase_payments" ADD CONSTRAINT "purchase_payments_cash_account_id_fkey" FOREIGN KEY ("cash_account_id") REFERENCES "cash_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_cash_account_id_fkey" FOREIGN KEY ("cash_account_id") REFERENCES "cash_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "cash_accounts" ADD CONSTRAINT "cash_accounts_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_cash_account_id_fkey" FOREIGN KEY ("cash_account_id") REFERENCES "cash_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_expense_id_fkey" FOREIGN KEY ("expense_id") REFERENCES "expenses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_pen_id_fkey" FOREIGN KEY ("pen_id") REFERENCES "pens"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "animal_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "farm_tasks" ADD CONSTRAINT "farm_tasks_animal_id_fkey" FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "notification_logs" ADD CONSTRAINT "notification_logs_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "notification_logs" ADD CONSTRAINT "notification_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_farm_id_fkey" FOREIGN KEY ("farm_id") REFERENCES "farms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
ALTER TABLE "subscription_invoices" ADD CONSTRAINT "subscription_invoices_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- Campos de crédito en clientes (para bases donde `customers` ya existía).

ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "payment_terms" "PaymentTerms" NOT NULL DEFAULT 'CASH';

ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "credit_limit_bob" DOUBLE PRECISION NOT NULL DEFAULT 0;

ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "credit_term_days" INTEGER NOT NULL DEFAULT 0;
