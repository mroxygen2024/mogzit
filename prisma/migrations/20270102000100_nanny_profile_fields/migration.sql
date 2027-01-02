-- PROF-02, PROF-03: service area and work preferences.
ALTER TABLE "nanny_profiles"
  ADD COLUMN "city" TEXT,
  ADD COLUMN "sub_city" TEXT,
  ADD COLUMN "service_locations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "service_types" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "employment_types" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
