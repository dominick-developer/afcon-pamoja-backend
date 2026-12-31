DO $$ BEGIN
  EXECUTE 'CREATE TYPE "ProductType" AS ENUM (''PHYSICAL'', ''SERVICE'', ''DIGITAL'', ''BOOKABLE'')';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TYPE "InventoryMovementType" AS ENUM (''SALE'', ''RESTOCK'', ''ADJUSTMENT'', ''RETURN'', ''DAMAGED'', ''TRANSFER'', ''CORRECTION'')';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TYPE "OrderSourceChannel" AS ENUM (''MAVO_FAN'', ''BUSINESS_STORE'', ''PRODUCT_LINK'', ''SERVICE_LINK'', ''EXTERNAL'')';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TYPE "FulfillmentType" AS ENUM (''CUSTOMER_PICKUP'', ''BUSINESS_DELIVERY'', ''MAVO_PROVIDER'')';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TYPE "SupportModule" AS ENUM (''BUSINESSES'', ''FAN'', ''TOURISM'', ''PROVIDERS'')';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TYPE "TicketPriority" AS ENUM (''NORMAL'', ''HIGH'', ''URGENT'')';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TYPE "TicketStatus" AS ENUM (''OPEN'', ''ASSIGNED'', ''IN_PROGRESS'', ''WAITING_FOR_CUSTOMER'', ''RESOLVED'', ''CLOSED'')';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS ''REJECTED''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS ''READY''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS ''DISPATCHED''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS ''IN_DELIVERY''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS ''COMPLETED''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS ''RETURN_REQUESTED''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS ''RETURN_APPROVED''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS ''RETURNED''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS ''REFUND_PENDING''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'BEGIN';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TYPE "PaymentStatus_new" AS ENUM (''PENDING'', ''AUTHORIZED'', ''PAID'', ''PARTIALLY_PAID'', ''FAILED'', ''REFUNDED'')';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "payment_transactions" ALTER COLUMN "status" DROP DEFAULT';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "orders" ALTER COLUMN "paymentStatus" TYPE "PaymentStatus_new" USING ("paymentStatus"::text::"PaymentStatus_new")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "payment_transactions" ALTER COLUMN "status" TYPE "PaymentStatus_new" USING ("status"::text::"PaymentStatus_new")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "PaymentStatus" RENAME TO "PaymentStatus_old"';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TYPE "PaymentStatus_new" RENAME TO "PaymentStatus"';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'DROP TYPE "PaymentStatus_old"';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "payment_transactions" ALTER COLUMN "status" SET DEFAULT ''PENDING''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'COMMIT';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'DROP INDEX "products_business_id_idx"';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'DROP INDEX "products_category_id_idx"';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'DROP INDEX "products_status_idx"';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "business_profiles" ADD COLUMN     "alt_phone" VARCHAR(30),
ADD COLUMN     "business_size" VARCHAR(20),
ADD COLUMN     "facebook" VARCHAR(150),
ADD COLUMN     "instagram" VARCHAR(150),
ADD COLUMN     "legal_name" VARCHAR(200),
ADD COLUMN     "linkedin" VARCHAR(150),
ADD COLUMN     "number_of_employees" INTEGER,
ADD COLUMN     "ownership_type" VARCHAR(50),
ADD COLUMN     "profileSlug" VARCHAR(100),
ADD COLUMN     "tagline" VARCHAR(255),
ADD COLUMN     "tax_id" VARCHAR(50),
ADD COLUMN     "tiktok" VARCHAR(150),
ADD COLUMN     "visibility" VARCHAR(20) NOT NULL DEFAULT ''public'',
ADD COLUMN     "whatsapp_number" VARCHAR(30),
ADD COLUMN     "year_established" INTEGER';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "business_locations" ADD COLUMN     "branch_email" VARCHAR(255),
ADD COLUMN     "branch_name" VARCHAR(150),
ADD COLUMN     "branch_phone" VARCHAR(30)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "business_hours" ADD COLUMN     "is_24_hours" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_closed" BOOLEAN NOT NULL DEFAULT false';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "business_media" ADD COLUMN     "is_cover" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "section" VARCHAR(30) NOT NULL DEFAULT ''general''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "business_staff" ADD COLUMN     "permissions" JSONB NOT NULL DEFAULT ''{}''';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "business_verifications" ADD COLUMN     "authorized_rep_name" VARCHAR(150),
ADD COLUMN     "authorized_rep_phone" VARCHAR(30)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "business_reviews" ADD COLUMN     "entity_id" UUID,
ADD COLUMN     "entity_type" VARCHAR(20),
ADD COLUMN     "order_id" UUID,
ADD COLUMN     "responded_at" TIMESTAMPTZ(6),
ADD COLUMN     "verified_purchase" BOOLEAN NOT NULL DEFAULT false';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "products" ADD COLUMN     "allowBackorders" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "brand" TEXT,
ADD COLUMN     "compareAtPriceMinor" BIGINT,
ADD COLUMN     "costPriceMinor" BIGINT,
ADD COLUMN     "lowStockThreshold" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "productType" "ProductType" NOT NULL DEFAULT ''PHYSICAL'',
ADD COLUMN     "publishedAt" TIMESTAMP(3),
ADD COLUMN     "shortDescription" TEXT,
ADD COLUMN     "sku" TEXT,
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "viewCount" INTEGER NOT NULL DEFAULT 0';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "orders" ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "confirmedAt" TIMESTAMP(3),
ADD COLUMN     "confirmedBy" TEXT,
ADD COLUMN     "deliveryTrackingRef" TEXT,
ADD COLUMN     "driverId" TEXT,
ADD COLUMN     "externalOrderRef" TEXT,
ADD COLUMN     "fulfillmentType" "FulfillmentType",
ADD COLUMN     "paymentStatus" "PaymentStatus" NOT NULL DEFAULT ''PENDING'',
ADD COLUMN     "pickupCode" TEXT,
ADD COLUMN     "providerId" TEXT,
ADD COLUMN     "rejectedAt" TIMESTAMP(3),
ADD COLUMN     "rejectedBy" TEXT,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "sourceChannel" "OrderSourceChannel" NOT NULL DEFAULT ''MAVO_FAN'',
ADD COLUMN     "sourceReference" TEXT';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "business_settings" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "language" VARCHAR(5) NOT NULL DEFAULT ''sw'',
    "timezone" VARCHAR(50) NOT NULL DEFAULT ''Africa/Dar_es_Salaam'',
    "order_settings" JSONB NOT NULL DEFAULT ''{}'',
    "communication_settings" JSONB NOT NULL DEFAULT ''{}'',
    "privacy_settings" JSONB NOT NULL DEFAULT ''{}'',
    "allow_inquiries" BOOLEAN NOT NULL DEFAULT true,
    "allow_reviews" BOOLEAN NOT NULL DEFAULT true,
    "visibility" VARCHAR(20) NOT NULL DEFAULT ''public'',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "business_settings_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "business_metrics" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "profile_views" INTEGER NOT NULL DEFAULT 0,
    "profile_shares" INTEGER NOT NULL DEFAULT 0,
    "customer_inquiries" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "business_metrics_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "InventoryMovement" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "type" "InventoryMovementType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "performedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "OrderStatusHistory" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT NOT NULL,
    "note" TEXT,
    "changedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderStatusHistory_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "OrderApproval" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "reviewedBy" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "decisionReason" TEXT,
    "reviewNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderApproval_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "customers" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "user_id" UUID,
    "name" VARCHAR(200) NOT NULL,
    "email" VARCHAR(255),
    "phone" VARCHAR(20),
    "whatsapp" VARCHAR(20),
    "country_id" UUID,
    "city_id" UUID,
    "address" TEXT,
    "notes" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT ''active'',
    "source" VARCHAR(50),
    "marketing_consent" BOOLEAN NOT NULL DEFAULT false,
    "preferred_language" VARCHAR(5),
    "preferred_channel" VARCHAR(20),
    "recency_days" INTEGER,
    "frequency_count" INTEGER NOT NULL DEFAULT 0,
    "monetary_total_minor" BIGINT NOT NULL DEFAULT 0,
    "rfm_segment" VARCHAR(30),
    "first_order_at" TIMESTAMPTZ(6),
    "last_order_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "customer_groups" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "color" VARCHAR(20),
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customer_groups_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "customer_group_links" (
    "customer_id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "added_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_group_links_pkey" PRIMARY KEY ("customer_id","group_id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "customer_tags" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "color" VARCHAR(20),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_tags_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "customer_tag_links" (
    "customer_id" UUID NOT NULL,
    "tag_id" UUID NOT NULL,
    "added_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_tag_links_pkey" PRIMARY KEY ("customer_id","tag_id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "customer_notes" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "author_id" UUID,
    "content" TEXT NOT NULL,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customer_notes_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "customer_communications" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "channel" VARCHAR(20) NOT NULL,
    "direction" VARCHAR(10) NOT NULL,
    "subject" VARCHAR(255),
    "body" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT ''sent'',
    "sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_communications_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "campaigns" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "objective" VARCHAR(50) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT ''draft'',
    "channel" VARCHAR(30) NOT NULL,
    "starts_at" TIMESTAMPTZ(6),
    "ends_at" TIMESTAMPTZ(6),
    "budget_minor" BIGINT NOT NULL DEFAULT 0,
    "spent_minor" BIGINT NOT NULL DEFAULT 0,
    "audience_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "campaign_metrics" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "conversions" INTEGER NOT NULL DEFAULT 0,
    "revenue_minor" BIGINT NOT NULL DEFAULT 0,
    "spend_minor" BIGINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_metrics_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "coupons" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "campaign_id" UUID,
    "code" VARCHAR(50) NOT NULL,
    "type" VARCHAR(20) NOT NULL,
    "value" DECIMAL(18,2),
    "min_order_minor" BIGINT,
    "max_uses" INTEGER,
    "used_count" INTEGER NOT NULL DEFAULT 0,
    "per_customer_limit" INTEGER,
    "starts_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "coupons_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "promotions" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "campaign_id" UUID,
    "product_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "type" VARCHAR(30) NOT NULL,
    "discount_minor" BIGINT,
    "discount_pct" DECIMAL(5,2),
    "starts_at" TIMESTAMPTZ(6),
    "ends_at" TIMESTAMPTZ(6),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promotions_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "marketing_audiences" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" VARCHAR(500),
    "rules" JSONB NOT NULL DEFAULT ''{}'',
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "marketing_audiences_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "marketing_budgets" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "period" VARCHAR(20) NOT NULL,
    "budget_minor" BIGINT NOT NULL,
    "spent_minor" BIGINT NOT NULL DEFAULT 0,
    "currency_code" VARCHAR(3) NOT NULL,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "marketing_budgets_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "marketing_settings" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "default_currency" VARCHAR(3) NOT NULL DEFAULT ''TZS'',
    "retargeting_enabled" BOOLEAN NOT NULL DEFAULT false,
    "consent_required" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "marketing_settings_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "analytics_events" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "event_type" VARCHAR(50) NOT NULL,
    "entity_type" VARCHAR(50),
    "entity_id" UUID,
    "channel" VARCHAR(30),
    "user_id" UUID,
    "session_id" VARCHAR(100),
    "referrer" TEXT,
    "metadata" JSONB DEFAULT ''{}'',
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dedup_key" VARCHAR(150),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "saved_reports" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "report_type" VARCHAR(50) NOT NULL,
    "filters" JSONB NOT NULL DEFAULT ''{}'',
    "date_range" JSONB,
    "is_scheduled" BOOLEAN NOT NULL DEFAULT false,
    "schedule_cron" VARCHAR(100),
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "saved_reports_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "export_history" (
    "id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "saved_report_id" UUID,
    "report_type" VARCHAR(50) NOT NULL,
    "format" VARCHAR(10) NOT NULL,
    "filters" JSONB NOT NULL DEFAULT ''{}'',
    "date_range" JSONB,
    "file_url" TEXT,
    "file_size" INTEGER,
    "status" VARCHAR(20) NOT NULL DEFAULT ''pending'',
    "error_message" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "export_history_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "review_responses" (
    "id" UUID NOT NULL,
    "review_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "review_responses_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "review_reports" (
    "id" UUID NOT NULL,
    "review_id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "reason" VARCHAR(50) NOT NULL,
    "details" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT ''pending'',
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_reports_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "review_appeals" (
    "id" UUID NOT NULL,
    "review_id" UUID NOT NULL,
    "appellant_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT ''pending'',
    "resolution" TEXT,
    "resolved_by" UUID,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_appeals_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "review_media" (
    "id" UUID NOT NULL,
    "review_id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "media_type" VARCHAR(20) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_media_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "review_moderation_logs" (
    "id" UUID NOT NULL,
    "review_id" UUID NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "reason" TEXT,
    "moderator_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_moderation_logs_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "support_categories" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(500),
    "icon" VARCHAR(50),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_categories_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "support_tickets" (
    "id" UUID NOT NULL,
    "ticket_number" VARCHAR(30) NOT NULL,
    "user_id" UUID NOT NULL,
    "module" "SupportModule" NOT NULL DEFAULT ''BUSINESSES'',
    "account_id" UUID,
    "business_id" UUID,
    "category_id" UUID NOT NULL,
    "assigned_agent_id" UUID,
    "subject" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "priority" "TicketPriority" NOT NULL DEFAULT ''NORMAL'',
    "status" "TicketStatus" NOT NULL DEFAULT ''OPEN'',
    "related_order_id" UUID,
    "related_product_id" UUID,
    "resolved_at" TIMESTAMPTZ(6),
    "closed_at" TIMESTAMPTZ(6),
    "last_activity_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "support_messages" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "author_type" VARCHAR(20) NOT NULL,
    "body" TEXT NOT NULL,
    "is_internal" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_messages_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "support_attachments" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "message_id" UUID,
    "url" TEXT NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "file_type" VARCHAR(50) NOT NULL,
    "file_size" INTEGER,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_attachments_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "support_agents" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "display_name" VARCHAR(150) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT ''active'',
    "max_tickets" INTEGER NOT NULL DEFAULT 20,
    "specialities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "support_agents_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "support_status_history" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "from_status" "TicketStatus",
    "to_status" "TicketStatus" NOT NULL,
    "changed_by" UUID NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_status_history_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "support_satisfaction" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_satisfaction_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "help_article_categories" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "icon" VARCHAR(50),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "help_article_categories_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "help_articles" (
    "id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "slug" VARCHAR(150) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "excerpt" VARCHAR(500),
    "body" TEXT NOT NULL,
    "video_url" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "helpful_count" INTEGER NOT NULL DEFAULT 0,
    "not_helpful_count" INTEGER NOT NULL DEFAULT 0,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(20) NOT NULL DEFAULT ''published'',
    "language" VARCHAR(5) NOT NULL DEFAULT ''en'',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "help_articles_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "help_article_feedback" (
    "id" UUID NOT NULL,
    "article_id" UUID NOT NULL,
    "user_id" UUID,
    "helpful" BOOLEAN NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "help_article_feedback_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "feature_requests" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "module" "SupportModule" NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "upvotes" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(20) NOT NULL DEFAULT ''pending'',
    "admin_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "feature_requests_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE TABLE IF NOT EXISTS "system_incidents" (
    "id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT NOT NULL,
    "severity" VARCHAR(20) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT ''investigating'',
    "affected_modules" "SupportModule"[],
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "system_incidents_pkey" PRIMARY KEY ("id")
)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "business_settings_business_id_key" ON "business_settings"("business_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "business_metrics_business_id_key" ON "business_metrics"("business_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "InventoryMovement_variantId_createdAt_idx" ON "InventoryMovement"("variantId", "createdAt")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "OrderStatusHistory_orderId_createdAt_idx" ON "OrderStatusHistory"("orderId", "createdAt")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "OrderApproval_orderId_idx" ON "OrderApproval"("orderId")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "customers_business_id_status_idx" ON "customers"("business_id", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "customers_business_id_rfm_segment_idx" ON "customers"("business_id", "rfm_segment")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "customers_business_id_last_order_at_idx" ON "customers"("business_id", "last_order_at" DESC)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "customers_business_id_user_id_key" ON "customers"("business_id", "user_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "customers_business_id_phone_key" ON "customers"("business_id", "phone")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "customer_groups_business_id_idx" ON "customer_groups"("business_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "customer_groups_business_id_name_key" ON "customer_groups"("business_id", "name")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "customer_tags_business_id_idx" ON "customer_tags"("business_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "customer_tags_business_id_name_key" ON "customer_tags"("business_id", "name")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "customer_notes_customer_id_created_at_idx" ON "customer_notes"("customer_id", "created_at" DESC)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "customer_communications_customer_id_created_at_idx" ON "customer_communications"("customer_id", "created_at" DESC)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "campaigns_business_id_status_idx" ON "campaigns"("business_id", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "campaigns_business_id_starts_at_idx" ON "campaigns"("business_id", "starts_at")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "campaign_metrics_campaign_id_date_idx" ON "campaign_metrics"("campaign_id", "date")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "campaign_metrics_campaign_id_date_key" ON "campaign_metrics"("campaign_id", "date")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "coupons_business_id_is_active_idx" ON "coupons"("business_id", "is_active")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "coupons_business_id_code_key" ON "coupons"("business_id", "code")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "promotions_business_id_is_active_idx" ON "promotions"("business_id", "is_active")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "marketing_audiences_business_id_idx" ON "marketing_audiences"("business_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "marketing_budgets_business_id_period_idx" ON "marketing_budgets"("business_id", "period")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "marketing_settings_business_id_key" ON "marketing_settings"("business_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "analytics_events_dedup_key_key" ON "analytics_events"("dedup_key")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "analytics_events_business_id_event_type_occurred_at_idx" ON "analytics_events"("business_id", "event_type", "occurred_at")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "analytics_events_business_id_channel_occurred_at_idx" ON "analytics_events"("business_id", "channel", "occurred_at")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "analytics_events_business_id_entity_type_entity_id_idx" ON "analytics_events"("business_id", "entity_type", "entity_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "saved_reports_business_id_report_type_idx" ON "saved_reports"("business_id", "report_type")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "export_history_business_id_created_at_idx" ON "export_history"("business_id", "created_at" DESC)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "review_responses_review_id_idx" ON "review_responses"("review_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "review_responses_review_id_key" ON "review_responses"("review_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "review_reports_review_id_status_idx" ON "review_reports"("review_id", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "review_reports_review_id_reporter_id_key" ON "review_reports"("review_id", "reporter_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "review_appeals_review_id_status_idx" ON "review_appeals"("review_id", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "review_media_review_id_idx" ON "review_media"("review_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "review_moderation_logs_review_id_created_at_idx" ON "review_moderation_logs"("review_id", "created_at" DESC)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "support_categories_slug_key" ON "support_categories"("slug")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "support_tickets_ticket_number_key" ON "support_tickets"("ticket_number")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "support_tickets_user_id_status_idx" ON "support_tickets"("user_id", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "support_tickets_assigned_agent_id_status_idx" ON "support_tickets"("assigned_agent_id", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "support_tickets_module_status_idx" ON "support_tickets"("module", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "support_tickets_priority_status_idx" ON "support_tickets"("priority", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "support_tickets_created_at_idx" ON "support_tickets"("created_at" DESC)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "support_messages_ticket_id_created_at_idx" ON "support_messages"("ticket_id", "created_at")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "support_attachments_ticket_id_idx" ON "support_attachments"("ticket_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "support_agents_user_id_key" ON "support_agents"("user_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "support_status_history_ticket_id_created_at_idx" ON "support_status_history"("ticket_id", "created_at")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "support_satisfaction_ticket_id_key" ON "support_satisfaction"("ticket_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "help_article_categories_slug_key" ON "help_article_categories"("slug")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "help_articles_slug_key" ON "help_articles"("slug")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "help_articles_category_id_status_idx" ON "help_articles"("category_id", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "help_articles_status_language_idx" ON "help_articles"("status", "language")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "help_article_feedback_article_id_idx" ON "help_article_feedback"("article_id")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "feature_requests_module_status_idx" ON "feature_requests"("module", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "feature_requests_upvotes_idx" ON "feature_requests"("upvotes" DESC)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "system_incidents_status_started_at_idx" ON "system_incidents"("status", "started_at" DESC)';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "business_profiles_profileSlug_key" ON "business_profiles"("profileSlug")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "products_business_id_status_idx" ON "products"("business_id", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "products_business_id_productType_idx" ON "products"("business_id", "productType")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE UNIQUE INDEX "products_business_id_sku_key" ON "products"("business_id", "sku")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "orders_business_id_status_idx" ON "orders"("business_id", "status")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "orders_business_id_sourceChannel_idx" ON "orders"("business_id", "sourceChannel")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'CREATE INDEX "orders_business_id_created_at_idx" ON "orders"("business_id", "created_at")';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "business_settings" ADD CONSTRAINT "business_settings_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "business_metrics" ADD CONSTRAINT "business_metrics_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "OrderStatusHistory" ADD CONSTRAINT "OrderStatusHistory_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "OrderApproval" ADD CONSTRAINT "OrderApproval_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customers" ADD CONSTRAINT "customers_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customers" ADD CONSTRAINT "customers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customers" ADD CONSTRAINT "customers_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE SET NULL ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customers" ADD CONSTRAINT "customers_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE SET NULL ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customer_groups" ADD CONSTRAINT "customer_groups_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customer_group_links" ADD CONSTRAINT "customer_group_links_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customer_group_links" ADD CONSTRAINT "customer_group_links_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "customer_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customer_tags" ADD CONSTRAINT "customer_tags_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customer_tag_links" ADD CONSTRAINT "customer_tag_links_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customer_tag_links" ADD CONSTRAINT "customer_tag_links_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "customer_tags"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customer_notes" ADD CONSTRAINT "customer_notes_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customer_notes" ADD CONSTRAINT "customer_notes_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "customer_communications" ADD CONSTRAINT "customer_communications_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_audience_id_fkey" FOREIGN KEY ("audience_id") REFERENCES "marketing_audiences"("id") ON DELETE SET NULL ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "campaign_metrics" ADD CONSTRAINT "campaign_metrics_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "coupons" ADD CONSTRAINT "coupons_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "coupons" ADD CONSTRAINT "coupons_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "promotions" ADD CONSTRAINT "promotions_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "promotions" ADD CONSTRAINT "promotions_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE SET NULL ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "marketing_audiences" ADD CONSTRAINT "marketing_audiences_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "marketing_budgets" ADD CONSTRAINT "marketing_budgets_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "marketing_settings" ADD CONSTRAINT "marketing_settings_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "saved_reports" ADD CONSTRAINT "saved_reports_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "export_history" ADD CONSTRAINT "export_history_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "export_history" ADD CONSTRAINT "export_history_saved_report_id_fkey" FOREIGN KEY ("saved_report_id") REFERENCES "saved_reports"("id") ON DELETE SET NULL ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "review_responses" ADD CONSTRAINT "review_responses_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "business_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "review_responses" ADD CONSTRAINT "review_responses_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "review_reports" ADD CONSTRAINT "review_reports_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "business_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "review_reports" ADD CONSTRAINT "review_reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "review_appeals" ADD CONSTRAINT "review_appeals_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "business_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "review_appeals" ADD CONSTRAINT "review_appeals_appellant_id_fkey" FOREIGN KEY ("appellant_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "review_media" ADD CONSTRAINT "review_media_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "business_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "review_moderation_logs" ADD CONSTRAINT "review_moderation_logs_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "business_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "support_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assigned_agent_id_fkey" FOREIGN KEY ("assigned_agent_id") REFERENCES "support_agents"("id") ON DELETE SET NULL ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE SET NULL ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_attachments" ADD CONSTRAINT "support_attachments_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_attachments" ADD CONSTRAINT "support_attachments_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "support_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_agents" ADD CONSTRAINT "support_agents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_status_history" ADD CONSTRAINT "support_status_history_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "support_satisfaction" ADD CONSTRAINT "support_satisfaction_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "help_articles" ADD CONSTRAINT "help_articles_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "help_article_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

DO $$ BEGIN
  EXECUTE 'ALTER TABLE "help_article_feedback" ADD CONSTRAINT "help_article_feedback_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "help_articles"("id") ON DELETE CASCADE ON UPDATE CASCADE';
EXCEPTION WHEN duplicate_object OR duplicate_table OR duplicate_column OR undefined_object OR invalid_table_definition THEN NULL;
END $$;

