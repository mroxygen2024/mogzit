-- Feature 012: caregiver credentials, references and experience.
ALTER TYPE "CredentialStatus" ADD VALUE 'RESUBMISSION_REQUIRED';

ALTER TABLE "caregiver_credentials"
  ALTER COLUMN "private_object_key" DROP NOT NULL,
  ADD COLUMN "content_type" TEXT,
  ADD COLUMN "referee_name" TEXT,
  ADD COLUMN "relationship" TEXT,
  ADD COLUMN "encrypted_contact" TEXT,
  ADD COLUMN "consented_at" TIMESTAMPTZ(3),
  ADD COLUMN "decided_at" TIMESTAMPTZ(3),
  ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- A reference has no document; everything else must have one.
ALTER TABLE "caregiver_credentials" ADD CONSTRAINT "caregiver_credentials_document_check"
  CHECK (("type" = 'REFERENCE') = ("private_object_key" IS NULL));

DROP INDEX "caregiver_credentials_status_idx";
CREATE INDEX "caregiver_credentials_status_created_at_idx" ON "caregiver_credentials"("status", "created_at");
-- One document of a kind can wait for review at a time.
CREATE UNIQUE INDEX "caregiver_credentials_one_pending_key" ON "caregiver_credentials"("nanny_id", "type")
  WHERE "status" = 'SUBMITTED' AND "type" <> 'REFERENCE';

CREATE TABLE "caregiver_experiences" (
  "id" UUID NOT NULL,
  "nanny_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "place" TEXT NOT NULL,
  "start_month" TEXT NOT NULL,
  "end_month" TEXT,
  "duties" TEXT NOT NULL,
  CONSTRAINT "caregiver_experiences_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "caregiver_experiences_nanny_id_idx" ON "caregiver_experiences"("nanny_id");
ALTER TABLE "caregiver_experiences" ADD CONSTRAINT "caregiver_experiences_nanny_id_fkey"
  FOREIGN KEY ("nanny_id") REFERENCES "nanny_profiles"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
