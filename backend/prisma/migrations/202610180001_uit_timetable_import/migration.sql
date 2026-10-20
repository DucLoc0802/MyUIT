CREATE TABLE "TimetableImport" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "digest" CHAR(64) NOT NULL,
    "fileName" VARCHAR(200) NOT NULL,
    "periodMinutes" INTEGER NOT NULL CHECK ("periodMinutes" BETWEEN 1 AND 45),
    "sections" JSONB NOT NULL,
    "selectedCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TimetableImport_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TimetableImport_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TimetableImport_ownerId_digest_key" ON "TimetableImport"("ownerId", "digest");
CREATE INDEX "TimetableImport_ownerId_createdAt_idx" ON "TimetableImport"("ownerId", "createdAt");
