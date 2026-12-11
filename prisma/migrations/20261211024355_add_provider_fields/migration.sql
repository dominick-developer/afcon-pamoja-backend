-- CreateEnum
CREATE TYPE "ProviderType" AS ENUM ('ACCOMMODATION', 'TOURISM', 'TOUR_GUIDE', 'TRANSPORT', 'CAR_RENTAL', 'TRAVEL_AGENCY', 'EVENT_ORGANIZER', 'OTHER');

-- AlterTable
ALTER TABLE "business_profiles" ADD COLUMN     "provider_details" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "business_subscriptions" ADD COLUMN     "provider_type" "ProviderType";
