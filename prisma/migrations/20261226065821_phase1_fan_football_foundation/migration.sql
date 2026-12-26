/*
  Warnings:

  - A unique constraint covering the columns `[username]` on the table `user_profiles` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "TeamType" AS ENUM ('CLUB', 'NATIONAL');

-- CreateEnum
CREATE TYPE "MatchDataStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DataChangeStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "match_events" ADD COLUMN     "data_status" "MatchDataStatus" NOT NULL DEFAULT 'PUBLISHED',
ADD COLUMN     "player_name" VARCHAR(150),
ADD COLUMN     "source_reference" VARCHAR(200);

-- AlterTable
ALTER TABLE "match_reminders" ADD COLUMN     "fired_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "matches" ADD COLUMN     "data_status" "MatchDataStatus" NOT NULL DEFAULT 'PUBLISHED',
ADD COLUMN     "last_updated_at" TIMESTAMPTZ(6),
ADD COLUMN     "season_id" UUID,
ADD COLUMN     "source_reference" VARCHAR(200);

-- AlterTable
ALTER TABLE "teams" ADD COLUMN     "description" TEXT,
ADD COLUMN     "social_links" JSONB,
ADD COLUMN     "team_type" "TeamType" NOT NULL DEFAULT 'CLUB',
ADD COLUMN     "verification_status" VARCHAR(20) NOT NULL DEFAULT 'pending',
ADD COLUMN     "verified_at" TIMESTAMPTZ(6),
ADD COLUMN     "verified_by" UUID,
ADD COLUMN     "website_url" TEXT;

-- AlterTable
ALTER TABLE "user_profiles" ADD COLUMN     "display_name" VARCHAR(150),
ADD COLUMN     "username" VARCHAR(50);

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "partner_id" UUID;

-- CreateTable
CREATE TABLE "seasons" (
    "id" UUID NOT NULL,
    "tournament_id" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "start_date" DATE,
    "end_date" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_sources" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "source_type" VARCHAR(50) NOT NULL,
    "url" TEXT,
    "reliability_notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "data_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_change_logs" (
    "id" UUID NOT NULL,
    "entity_type" VARCHAR(50) NOT NULL,
    "entity_id" UUID NOT NULL,
    "change_type" VARCHAR(30) NOT NULL,
    "old_value" JSONB,
    "new_value" JSONB,
    "operator_id" UUID NOT NULL,
    "verifier_id" UUID,
    "source_id" UUID,
    "status" "DataChangeStatus" NOT NULL DEFAULT 'PENDING',
    "rejection_reason" TEXT,
    "match_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ(6),

    CONSTRAINT "data_change_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_partners" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "logo_url" TEXT,
    "website_url" TEXT,
    "contact_email" VARCHAR(255),
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "contract_ref" VARCHAR(150),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "media_partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_articles" (
    "id" UUID NOT NULL,
    "partner_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(255) NOT NULL,
    "summary" TEXT,
    "body" TEXT NOT NULL,
    "cover_url" TEXT,
    "category" VARCHAR(50),
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "source_url" TEXT,
    "attribution" VARCHAR(255) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "submitted_by" UUID,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "news_articles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "deep_link" VARCHAR(255),
    "data" JSONB NOT NULL DEFAULT '{}',
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_representatives" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "role" VARCHAR(30) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "invited_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "team_representatives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_announcements" (
    "id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "cover_url" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "submitted_by" UUID NOT NULL,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "team_announcements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "seasons_tournament_id_is_active_idx" ON "seasons"("tournament_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "seasons_tournament_id_name_key" ON "seasons"("tournament_id", "name");

-- CreateIndex
CREATE INDEX "data_sources_source_type_is_active_idx" ON "data_sources"("source_type", "is_active");

-- CreateIndex
CREATE INDEX "data_change_logs_status_created_at_idx" ON "data_change_logs"("status", "created_at");

-- CreateIndex
CREATE INDEX "data_change_logs_entity_type_entity_id_idx" ON "data_change_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "data_change_logs_operator_id_idx" ON "data_change_logs"("operator_id");

-- CreateIndex
CREATE INDEX "data_change_logs_verifier_id_idx" ON "data_change_logs"("verifier_id");

-- CreateIndex
CREATE INDEX "data_change_logs_match_id_idx" ON "data_change_logs"("match_id");

-- CreateIndex
CREATE UNIQUE INDEX "media_partners_slug_key" ON "media_partners"("slug");

-- CreateIndex
CREATE INDEX "media_partners_status_idx" ON "media_partners"("status");

-- CreateIndex
CREATE UNIQUE INDEX "news_articles_slug_key" ON "news_articles"("slug");

-- CreateIndex
CREATE INDEX "news_articles_status_published_at_idx" ON "news_articles"("status", "published_at" DESC);

-- CreateIndex
CREATE INDEX "news_articles_partner_id_idx" ON "news_articles"("partner_id");

-- CreateIndex
CREATE INDEX "news_articles_category_idx" ON "news_articles"("category");

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_idx" ON "notifications"("user_id", "read_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "team_representatives_team_id_status_idx" ON "team_representatives"("team_id", "status");

-- CreateIndex
CREATE INDEX "team_representatives_status_idx" ON "team_representatives"("status");

-- CreateIndex
CREATE UNIQUE INDEX "team_representatives_user_id_team_id_key" ON "team_representatives"("user_id", "team_id");

-- CreateIndex
CREATE INDEX "team_announcements_team_id_status_published_at_idx" ON "team_announcements"("team_id", "status", "published_at" DESC);

-- CreateIndex
CREATE INDEX "team_announcements_status_created_at_idx" ON "team_announcements"("status", "created_at");

-- CreateIndex
CREATE INDEX "teams_verification_status_idx" ON "teams"("verification_status");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_username_key" ON "user_profiles"("username");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "media_partners"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_change_logs" ADD CONSTRAINT "data_change_logs_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_change_logs" ADD CONSTRAINT "data_change_logs_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_articles" ADD CONSTRAINT "news_articles_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "media_partners"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_articles" ADD CONSTRAINT "news_articles_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_articles" ADD CONSTRAINT "news_articles_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_representatives" ADD CONSTRAINT "team_representatives_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_representatives" ADD CONSTRAINT "team_representatives_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_announcements" ADD CONSTRAINT "team_announcements_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_announcements" ADD CONSTRAINT "team_announcements_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_announcements" ADD CONSTRAINT "team_announcements_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
