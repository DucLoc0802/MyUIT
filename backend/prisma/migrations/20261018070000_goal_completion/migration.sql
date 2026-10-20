-- Actual completion is unknown for older completed goals; do not backfill a fabricated date.
ALTER TABLE "LearningGoal" ADD COLUMN "completedAt" TIMESTAMPTZ(3);
