-- Additive storage only. Existing profile, raw attempts and registrations are untouched.
CREATE TABLE "PersonalWorkspace" (
  "ownerId" UUID NOT NULL,
  "plan" JSONB NOT NULL,
  "preferences" JSONB NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "PersonalWorkspace_pkey" PRIMARY KEY ("ownerId"),
  CONSTRAINT "PersonalWorkspace_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PersonalWorkspace_revision_check" CHECK ("revision" >= 0)
);
