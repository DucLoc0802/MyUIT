-- Additive reference tables only. No student rows or existing tables change.
CREATE TABLE "SharedCourse" (
  "code" VARCHAR(40) PRIMARY KEY,
  "name" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "credits" DECIMAL(5,2),
  "sourceReference" TEXT NOT NULL,
  "creditsSource" TEXT,
  "descriptionSource" TEXT,
  "requirements" JSONB NOT NULL,
  CONSTRAINT "SharedCourse_credits_check" CHECK ("credits" IS NULL OR ("credits" >= 0 AND "credits" <= 100 AND "creditsSource" IS NOT NULL))
);
CREATE TABLE "SharedCatalogProgram" ("id" VARCHAR(80) PRIMARY KEY, "metadata" JSONB NOT NULL);
CREATE TABLE "SharedCourseMembership" (
  "courseCode" VARCHAR(40) NOT NULL,
  "programId" VARCHAR(80) NOT NULL,
  "metadata" JSONB NOT NULL,
  PRIMARY KEY ("courseCode", "programId"),
  FOREIGN KEY ("courseCode") REFERENCES "SharedCourse"("code") ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY ("programId") REFERENCES "SharedCatalogProgram"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "SharedCourseMembership_programId_idx" ON "SharedCourseMembership"("programId");
