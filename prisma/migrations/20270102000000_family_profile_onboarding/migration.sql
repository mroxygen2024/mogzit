-- AlterTable
ALTER TABLE "family_profiles" ADD COLUMN     "contact_email" TEXT,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "sub_city" TEXT,
ADD COLUMN     "care_types" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "child_age_ranges" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "has_pets" BOOLEAN,
ADD COLUMN     "onboarding_step" INTEGER NOT NULL DEFAULT 0;
