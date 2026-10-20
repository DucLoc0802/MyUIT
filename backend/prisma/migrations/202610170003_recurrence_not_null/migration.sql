ALTER TABLE "CalendarEvent" DROP CONSTRAINT "event_recurrence_valid";
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "event_recurrence_valid" CHECK ((cardinality("weekdays") = 0 AND "recurrenceEnd" IS NULL) OR (cardinality("weekdays") > 0 AND "recurrenceEnd" IS NOT NULL AND "recurrenceEnd" >= "date" AND "recurrenceEnd" <= "date" + 730));
