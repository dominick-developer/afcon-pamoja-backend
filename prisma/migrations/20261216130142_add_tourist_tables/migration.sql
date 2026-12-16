/*
  Warnings:

  - A unique constraint covering the columns `[slug]` on the table `destinations` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "destinations" ADD COLUMN     "accessibility_info" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "experience_tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "family_friendly" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "slug" VARCHAR(200),
ADD COLUMN     "verification_status" VARCHAR(30) NOT NULL DEFAULT 'registered';

-- CreateTable
CREATE TABLE "tourist_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "middle_name" VARCHAR(100),
    "last_name" VARCHAR(100) NOT NULL,
    "date_of_birth" DATE,
    "gender" VARCHAR(20),
    "nationality" VARCHAR(2),
    "country_of_residence" VARCHAR(2),
    "profile_photo" TEXT,
    "preferred_language" VARCHAR(5) NOT NULL DEFAULT 'en',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tourist_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourist_travel_interests" (
    "id" UUID NOT NULL,
    "tourist_id" UUID NOT NULL,
    "interest_type" VARCHAR(50) NOT NULL,
    "interest_value" VARCHAR(200) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tourist_travel_interests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourist_preferences" (
    "id" UUID NOT NULL,
    "tourist_id" UUID NOT NULL,
    "accommodation_preferences" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "transport_preferences" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "budget_min" INTEGER,
    "budget_max" INTEGER,
    "currency" VARCHAR(3),
    "accessibility_requirements" TEXT,
    "family_or_group_travel" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tourist_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourist_travel_plans" (
    "id" UUID NOT NULL,
    "tourist_id" UUID NOT NULL,
    "plan_name" VARCHAR(200) NOT NULL,
    "start_date" DATE,
    "end_date" DATE,
    "travel_status" VARCHAR(20) NOT NULL DEFAULT 'planning',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tourist_travel_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourist_travel_plan_destinations" (
    "id" UUID NOT NULL,
    "travel_plan_id" UUID NOT NULL,
    "destination_id" UUID NOT NULL,
    "visit_order" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,

    CONSTRAINT "tourist_travel_plan_destinations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourist_saved_items" (
    "id" UUID NOT NULL,
    "tourist_id" UUID NOT NULL,
    "item_type" VARCHAR(50) NOT NULL,
    "item_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tourist_saved_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tourist_profiles_user_id_key" ON "tourist_profiles"("user_id");

-- CreateIndex
CREATE INDEX "tourist_travel_interests_tourist_id_idx" ON "tourist_travel_interests"("tourist_id");

-- CreateIndex
CREATE UNIQUE INDEX "tourist_preferences_tourist_id_key" ON "tourist_preferences"("tourist_id");

-- CreateIndex
CREATE INDEX "tourist_travel_plans_tourist_id_idx" ON "tourist_travel_plans"("tourist_id");

-- CreateIndex
CREATE INDEX "tourist_travel_plan_destinations_travel_plan_id_idx" ON "tourist_travel_plan_destinations"("travel_plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "tourist_travel_plan_destinations_travel_plan_id_destination_key" ON "tourist_travel_plan_destinations"("travel_plan_id", "destination_id");

-- CreateIndex
CREATE INDEX "tourist_saved_items_tourist_id_idx" ON "tourist_saved_items"("tourist_id");

-- CreateIndex
CREATE UNIQUE INDEX "tourist_saved_items_tourist_id_item_type_item_id_key" ON "tourist_saved_items"("tourist_id", "item_type", "item_id");

-- CreateIndex
CREATE UNIQUE INDEX "destinations_slug_key" ON "destinations"("slug");

-- CreateIndex
CREATE INDEX "destinations_verification_status_idx" ON "destinations"("verification_status");

-- AddForeignKey
ALTER TABLE "tourist_profiles" ADD CONSTRAINT "tourist_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourist_travel_interests" ADD CONSTRAINT "tourist_travel_interests_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "tourist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourist_preferences" ADD CONSTRAINT "tourist_preferences_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "tourist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourist_travel_plans" ADD CONSTRAINT "tourist_travel_plans_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "tourist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourist_travel_plan_destinations" ADD CONSTRAINT "tourist_travel_plan_destinations_travel_plan_id_fkey" FOREIGN KEY ("travel_plan_id") REFERENCES "tourist_travel_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourist_travel_plan_destinations" ADD CONSTRAINT "tourist_travel_plan_destinations_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourist_saved_items" ADD CONSTRAINT "tourist_saved_items_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "tourist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
