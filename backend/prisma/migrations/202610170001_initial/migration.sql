-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "displayName" VARCHAR(60) NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
    "academicProfile" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "tokenHash" CHAR(64) NOT NULL,
    "csrfToken" CHAR(64) NOT NULL,
    "userId" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateTable
CREATE TABLE "LearningGoal" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "reminder" BOOLEAN NOT NULL DEFAULT false,
    "color" TEXT NOT NULL DEFAULT 'blue',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LearningGoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoalDailyEntry" (
    "id" UUID NOT NULL,
    "goalId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "checkedIn" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT NOT NULL DEFAULT '',
    "rating" INTEGER,

    CONSTRAINT "GoalDailyEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalendarEvent" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "category" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "start" CHAR(5) NOT NULL,
    "end" CHAR(5) NOT NULL,
    "timezone" TEXT NOT NULL,
    "location" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "weekdays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "recurrenceEnd" DATE,

    CONSTRAINT "CalendarEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventRecurrenceException" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "cancelled" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT,
    "start" CHAR(5),
    "end" CHAR(5),
    "location" TEXT,

    CONSTRAINT "EventRecurrenceException_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentCourseRecord" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "courseCode" VARCHAR(40) NOT NULL,
    "courseName" VARCHAR(200) NOT NULL,
    "credits" DECIMAL(5,2) NOT NULL,
    "grade" DECIMAL(5,2),
    "semester" VARCHAR(60) NOT NULL,

    CONSTRAINT "StudentCourseRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegistrationPlan" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "sections" JSONB NOT NULL,

    CONSTRAINT "RegistrationPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "LearningGoal_ownerId_status_createdAt_id_idx" ON "LearningGoal"("ownerId", "status", "createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "GoalDailyEntry_goalId_date_key" ON "GoalDailyEntry"("goalId", "date");

-- CreateIndex
CREATE INDEX "CalendarEvent_ownerId_date_idx" ON "CalendarEvent"("ownerId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "EventRecurrenceException_eventId_date_key" ON "EventRecurrenceException"("eventId", "date");

-- CreateIndex
CREATE INDEX "StudentCourseRecord_ownerId_courseCode_idx" ON "StudentCourseRecord"("ownerId", "courseCode");

-- CreateIndex
CREATE INDEX "RegistrationPlan_ownerId_idx" ON "RegistrationPlan"("ownerId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningGoal" ADD CONSTRAINT "LearningGoal_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoalDailyEntry" ADD CONSTRAINT "GoalDailyEntry_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "LearningGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventRecurrenceException" ADD CONSTRAINT "EventRecurrenceException_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "CalendarEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentCourseRecord" ADD CONSTRAINT "StudentCourseRecord_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistrationPlan" ADD CONSTRAINT "RegistrationPlan_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

