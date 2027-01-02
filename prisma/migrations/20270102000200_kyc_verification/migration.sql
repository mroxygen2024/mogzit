-- Feature 010: public verification status names, review fields and private document pointers.
ALTER TYPE "VerificationStatus" RENAME VALUE 'IN_PROGRESS' TO 'PENDING';
ALTER TYPE "VerificationStatus" RENAME VALUE 'REVIEW_REQUIRED' TO 'UNDER_REVIEW';

CREATE TYPE "KycDocumentKind" AS ENUM ('FRONT', 'BACK', 'SELFIE');

ALTER TABLE "verification_sessions"
  ADD COLUMN "liveness_expires_at" TIMESTAMPTZ(3),
  ADD COLUMN "submitted_at" TIMESTAMPTZ(3),
  ADD COLUMN "decided_at" TIMESTAMPTZ(3),
  ADD COLUMN "decision_reason" TEXT;

CREATE TABLE "kyc_documents" (
  "id" UUID NOT NULL,
  "session_id" UUID NOT NULL,
  "kind" "KycDocumentKind" NOT NULL,
  "object_key" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kyc_documents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "verification_sessions_status_submitted_at_idx" ON "verification_sessions"("status", "submitted_at");
CREATE UNIQUE INDEX "kyc_documents_session_id_kind_key" ON "kyc_documents"("session_id", "kind");

ALTER TABLE "kyc_documents" ADD CONSTRAINT "kyc_documents_session_id_fkey"
  FOREIGN KEY ("session_id") REFERENCES "verification_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
