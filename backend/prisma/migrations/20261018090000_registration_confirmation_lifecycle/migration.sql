CREATE TABLE "ImportedCalendarBinding" (
  "eventId" UUID NOT NULL PRIMARY KEY,
  "importId" UUID NOT NULL,
  "code" VARCHAR(80) NOT NULL,
  "sourceDate" DATE NOT NULL,
  "meetingIndex" INTEGER NOT NULL CHECK ("meetingIndex" >= 0),
  "retained" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "ImportedCalendarBinding_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ImportedCalendarBinding_importId_fkey" FOREIGN KEY ("importId") REFERENCES "TimetableImport"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ImportedCalendarBinding_importId_code_idx" ON "ImportedCalendarBinding"("importId", "code");
CREATE TABLE "RegistrationConfirmationGroup" (
  "id" UUID NOT NULL PRIMARY KEY,
  "planId" UUID NOT NULL,
  "importId" UUID NOT NULL,
  "groupKey" VARCHAR(160) NOT NULL,
  "codes" TEXT[] NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "RegistrationConfirmationGroup_planId_fkey" FOREIGN KEY ("planId") REFERENCES "RegistrationPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "RegistrationConfirmationGroup_importId_fkey" FOREIGN KEY ("importId") REFERENCES "TimetableImport"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "RegistrationConfirmationGroup_planId_importId_groupKey_key" ON "RegistrationConfirmationGroup"("planId", "importId", "groupKey");
CREATE INDEX "RegistrationConfirmationGroup_planId_active_idx" ON "RegistrationConfirmationGroup"("planId", "active");
CREATE TABLE "ConfirmationCalendarBinding" (
  "groupId" UUID NOT NULL,
  "eventId" UUID NOT NULL,
  PRIMARY KEY ("groupId", "eventId"),
  CONSTRAINT "ConfirmationCalendarBinding_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "RegistrationConfirmationGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ConfirmationCalendarBinding_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ImportedCalendarBinding"("eventId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ConfirmationCalendarBinding_eventId_idx" ON "ConfirmationCalendarBinding"("eventId");
