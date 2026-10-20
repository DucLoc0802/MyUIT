CREATE TABLE "Curriculum" (
  "id" VARCHAR(80) NOT NULL PRIMARY KEY,
  "name" VARCHAR(200) NOT NULL,
  "currentVersionId" TEXT NOT NULL
);
CREATE TABLE "CurriculumVersion" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "curriculumId" VARCHAR(80) NOT NULL REFERENCES "Curriculum"("id") ON DELETE RESTRICT,
  "sourceHash" CHAR(64) NOT NULL,
  "document" JSONB NOT NULL,
  UNIQUE ("curriculumId", "sourceHash")
);
CREATE TABLE "CurriculumCourse" (
  "versionId" TEXT NOT NULL REFERENCES "CurriculumVersion"("id") ON DELETE RESTRICT,
  "courseCode" VARCHAR(40) NOT NULL REFERENCES "SharedCourse"("code") ON DELETE RESTRICT,
  "metadata" JSONB NOT NULL,
  PRIMARY KEY ("versionId", "courseCode")
);
-- The importer creates the pointer and immutable version in the same transaction.
ALTER TABLE "Curriculum" ADD CONSTRAINT "Curriculum_currentVersionId_fkey"
 FOREIGN KEY ("currentVersionId") REFERENCES "CurriculumVersion"("id")
 ON DELETE RESTRICT ON UPDATE RESTRICT DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX "CurriculumCourse_courseCode_idx" ON "CurriculumCourse"("courseCode");
CREATE TABLE "StudentCurriculumSelection" (
  "ownerId" UUID NOT NULL PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE,
  "versionId" TEXT REFERENCES "CurriculumVersion"("id") ON DELETE RESTRICT,
  "specializationId" VARCHAR(80) NOT NULL DEFAULT '',
  "pathwayId" VARCHAR(80) NOT NULL DEFAULT '',
  "seminarCourseCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "allocations" JSONB NOT NULL DEFAULT '[]',
  "revision" INTEGER NOT NULL DEFAULT 0 CHECK ("revision" >= 0)
);
