/*
  Warnings:

  - Added the required column `name` to the `tour_guides` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "tour_guides" ADD COLUMN     "contact_email" VARCHAR(255),
ADD COLUMN     "contact_phone" VARCHAR(30),
ADD COLUMN     "name" VARCHAR(150) NOT NULL,
ADD COLUMN     "photo_url" TEXT,
ADD COLUMN     "service_areas" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "opportunities" (
    "id" UUID NOT NULL,
    "business_id" UUID,
    "country_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "type" VARCHAR(50) NOT NULL DEFAULT 'job',
    "description" TEXT,
    "closing_at" TIMESTAMPTZ(6),
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "opportunities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "advertisements" (
    "id" UUID NOT NULL,
    "business_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "placement" VARCHAR(50) NOT NULL DEFAULT 'home_top',
    "budget_minor" BIGINT NOT NULL DEFAULT 0,
    "currency_code" VARCHAR(3) NOT NULL DEFAULT 'TZS',
    "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "advertisements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_templates" (
    "id" UUID NOT NULL,
    "template_code" VARCHAR(100) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "language" VARCHAR(5) NOT NULL DEFAULT 'sw',
    "channel" VARCHAR(20) NOT NULL DEFAULT 'push',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "opportunities_status_idx" ON "opportunities"("status");

-- CreateIndex
CREATE INDEX "advertisements_status_placement_idx" ON "advertisements"("status", "placement");

-- CreateIndex
CREATE UNIQUE INDEX "notification_templates_template_code_key" ON "notification_templates"("template_code");

-- AddForeignKey
ALTER TABLE "tour_guides" ADD CONSTRAINT "tour_guides_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
