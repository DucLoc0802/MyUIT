import { OpenAPIObject, SchemaObject } from '@nestjs/swagger';
import { academicProfileSchema } from './academic/academic.schema';
const string: SchemaObject = { type: 'string' };
const day: SchemaObject = { type: 'string', format: 'date' };
const object = (
  properties: Record<string, SchemaObject>,
  required = Object.keys(properties),
): SchemaObject => ({ type: 'object', properties, required });
const array = (items: SchemaObject): SchemaObject => ({ type: 'array', items });
const nullableString: SchemaObject = { type: 'string', nullable: true };
const daily = object({
  date: day,
  checkedIn: { type: 'boolean' },
  note: string,
  rating: { type: 'integer', nullable: true, minimum: 1, maximum: 10 },
});
const user = object({
  id: { type: 'string', format: 'uuid' },
  email: { type: 'string', format: 'email' },
  displayName: string,
  timezone: string,
  academicProfile: { type: 'boolean' },
});
const goal = object({
  id: { type: 'string', format: 'uuid' },
  ownerId: { type: 'string', format: 'uuid' },
  title: string,
  description: string,
  startDate: day,
  endDate: day,
  status: { type: 'string', enum: ['active', 'completed', 'archived'] },
  completedAt: {
    type: 'string',
    format: 'date-time',
    nullable: true,
    description:
      'Server-recorded actual completion instant; null for active/uncompleted or legacy completed goals with unknown dates. Repeated completion preserves it; reopening clears it.',
  },
  reminder: { type: 'boolean' },
  color: { type: 'string', enum: ['blue', 'violet', 'amber'] },
  entries: array(daily),
  statistics: object({
    asOfDate: day,
    currentStreak: { type: 'integer' },
    totalStudyDays: { type: 'integer' },
    remainingDays: { type: 'integer' },
  }),
  createdAt: { type: 'string', format: 'date-time' },
  updatedAt: { type: 'string', format: 'date-time' },
});
const rawEvent = object({
  id: { type: 'string', format: 'uuid' },
  ownerId: string,
  title: string,
  category: string,
  date: { type: 'string', format: 'date-time' },
  start: string,
  end: string,
  timezone: string,
  location: string,
  description: string,
  weekdays: array({ type: 'integer' }),
  recurrenceEnd: { type: 'string', format: 'date-time', nullable: true },
});
const occurrence = object({
  id: string,
  seriesId: string,
  occurrenceDate: day,
  date: day,
  title: string,
  start: string,
  end: string,
  timezone: string,
  category: string,
  location: string,
  description: string,
  weekdays: array({ type: 'integer' }),
  recurrenceEnd: { ...day, nullable: true },
  startsAt: { type: 'string', format: 'date-time' },
  endsAt: { type: 'string', format: 'date-time' },
  modified: { type: 'boolean' },
});
const importedClassMetadata = object({
  importId: { type: 'string', format: 'uuid' },
  code: string,
  courseCode: string,
  name: string,
  component: { type: 'string', enum: ['lecture', 'practice', 'other'] },
  parentClassCode: nullableString,
  format: string,
  lecturer: string,
  periods: array({ type: 'integer' }),
  start: string,
  end: string,
  sourceDate: day,
  startDate: day,
  endDate: day,
  confirmation: object({
    state: { type: 'string', enum: ['confirmed', 'retained', 'imported'] },
    groups: array(
      object({
        id: string,
        planId: string,
        planTitle: string,
        parentClassCode: string,
        codes: array(string),
      }),
    ),
  }),
});
for (const schema of [rawEvent, occurrence]) {
  schema.properties!.importedClass = {
    ...importedClassMetadata,
    readOnly: true,
    description:
      'Optional owned source provenance recovered by deterministic event ID; current event dates/clocks/location remain authoritative.',
  };
}
const record = object({
  id: string,
  ownerId: string,
  courseCode: string,
  courseName: string,
  credits: string,
  grade: nullableString,
  semester: string,
});
const exception = object({
  id: string,
  eventId: string,
  date: { type: 'string', format: 'date-time' },
  cancelled: { type: 'boolean' },
  title: nullableString,
  start: nullableString,
  end: nullableString,
  location: nullableString,
});
const sectionValidation = object(
  {
    valid: { type: 'boolean' },
    issues: array(
      object({
        kind: {
          type: 'string',
          enum: [
            'source',
            'missing_theory',
            'missing_practice',
            'mismatch',
            'duplicate_component',
          ],
        },
        code: string,
        relatedCodes: array(string),
        message: string,
      }),
    ),
    creditSummary: object({
      knownCredits: { type: 'number' },
      complete: { type: 'boolean' },
      courses: array(
        object({
          courseCode: string,
          credits: { type: 'number', nullable: true },
          components: array(
            object({ code: string, component: string, sourceCredits: string }),
          ),
        }),
      ),
    }),
  },
  ['valid', 'issues'],
);
const validation = object(
  {
    valid: { type: 'boolean' },
    conflicts: array(object({ first: string, second: string, date: day })),
    sections: array({ type: 'object', additionalProperties: true }),
    occurrences: array(occurrence),
    unresolved: array(string),
    conflictCheckComplete: { type: 'boolean' },
    reason: string,
    sectionValidation,
  },
  ['valid', 'conflicts'],
);
const plan = object(
  {
    id: string,
    ownerId: string,
    title: string,
    confirmed: { type: 'boolean' },
    sections: array({ type: 'object', additionalProperties: true }),
    validation,
    attestation: string,
    source: { type: 'string', enum: ['imported'] },
    importId: { type: 'string', format: 'uuid' },
    registeredCodes: array(string),
    confirmationSummary: object({
      confirmedGroups: { type: 'integer' },
      calendarSeries: { type: 'integer' },
      groups: array(
        object({
          id: string,
          importId: string,
          parentClassCode: string,
          codes: array(string),
          active: { type: 'boolean' },
          calendarSeries: { type: 'integer' },
          missingSeries: { type: 'integer' },
        }),
      ),
    }),
  },
  ['id', 'ownerId', 'title', 'confirmed', 'sections'],
);
const error = object({
  error: object({ code: string, message: string, details: array(string) }, [
    'code',
    'message',
  ]),
  requestId: string,
});
const importedSection = object({
  code: string,
  courseCode: string,
  name: string,
  format: string,
  theoryCode: string,
  component: { type: 'string', enum: ['lecture', 'practice', 'other'] },
  parentClassCode: nullableString,
  practiceRequired: { type: 'boolean' },
  pairingIssues: array(string),
  lecturer: string,
  credits: string,
  semester: string,
  academicYear: string,
  startDate: string,
  endDate: string,
  weekInterval: { type: 'integer' },
  scheduleStatus: {
    type: 'string',
    enum: ['fixed', 'lecturer_arranged', 'unscheduled', 'needs_review'],
  },
  meetings: array(
    object({
      weekday: { type: 'integer' },
      periods: array({ type: 'integer' }),
      start: string,
      end: string,
      location: string,
    }),
  ),
  issues: array(string),
  sheet: string,
  row: { type: 'integer' },
  raw: { type: 'object', additionalProperties: string },
});
const timetableImport = object({
  id: { type: 'string', format: 'uuid' },
  ownerId: { type: 'string', format: 'uuid' },
  digest: string,
  fileName: string,
  periodMinutes: { type: 'integer', enum: [45] },
  sections: array(importedSection),
  selectedCodes: array(string),
  createdAt: { type: 'string', format: 'date-time' },
});
const importConflict = object({
  first: string,
  second: string,
  date: day,
  firstTitle: string,
  secondTitle: string,
});
export function enrichOpenApi(doc: OpenAPIObject): OpenAPIObject {
  for (const [path, item] of Object.entries(doc.paths))
    for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
      const operation = item?.[method];
      if (!operation) continue;
      for (const parameter of operation.parameters ?? [])
        if (
          'in' in parameter &&
          parameter.in === 'path' &&
          'schema' in parameter &&
          parameter.schema
        ) {
          parameter.schema =
            parameter.name === 'id'
              ? { type: 'string', format: 'uuid' }
              : parameter.name === 'date'
                ? day
                : parameter.schema;
        }
      if (operation.security?.length) {
        operation.responses['401'] = {
          description: 'UNAUTHENTICATED: missing/expired session',
        };
        operation.responses['404'] = {
          description: 'NOT_FOUND: missing or not owned',
        };
        if (method !== 'get')
          operation.parameters = [
            ...(operation.parameters ?? []),
            {
              in: 'header',
              name: 'X-CSRF-Token',
              required: true,
              schema: { type: 'string' },
              description: 'Returned by authentication/session endpoint',
            },
          ];
      }
      operation.responses['422'] = {
        description: 'VALIDATION_ERROR: invalid or unknown fields/date/period',
      };
      operation.responses['403'] = {
        description: 'FORBIDDEN: origin or CSRF rejected',
      };
      operation.responses['409'] = {
        description:
          'CONFLICT: duplicate email, inactive goal, stale confirmation impact or Calendar event linked to an active confirmation',
      };
      operation.responses['400'] = {
        description: 'BAD_REQUEST: malformed JSON or resource ID',
      };
      operation.responses['500'] = {
        description:
          'INTERNAL_ERROR: unexpected failure, no internal details disclosed',
      };
      if (path.includes('/auth/login') || path.includes('/auth/register'))
        operation.responses['429'] = {
          description: 'RATE_LIMITED: retry after the rate-limit window',
        };
      for (const [code, response] of Object.entries(operation.responses))
        if (Number(code) >= 400 && response && 'description' in response)
          response.content = { 'application/json': { schema: error } };
      let schema: SchemaObject | undefined;
      if (path.endsWith('/health')) schema = object({ status: string });
      else if (path.includes('/auth/') && !path.endsWith('/logout'))
        schema = object({ user, csrfToken: string });
      else if (path.endsWith('/users/me')) schema = user;
      else if (path.includes('/goals'))
        schema = path.includes('/entries')
          ? object({ items: array(daily) })
          : path.includes('/checkins/') || path.includes('/journal/')
            ? daily
            : path.endsWith('/goals') && method === 'get'
              ? array(goal)
              : goal;
      else if (path.endsWith('/events/week'))
        schema = object({ items: array(rawEvent) });
      else if (path.includes('/events') && path.includes('/exceptions/'))
        schema = exception;
      else if (path.includes('/events') && !path.includes('/exceptions/'))
        schema =
          path.endsWith('/events') && method === 'get'
            ? object({
                items: array(occurrence),
                conflicts: array(object({ first: string, second: string })),
                cancelledOccurrences: array(occurrence),
              })
            : {
                ...rawEvent,
                properties: {
                  ...rawEvent.properties,
                  exceptions: array(exception),
                },
              };
      else if (path.endsWith('/academic/records'))
        schema = method === 'get' ? array(record) : record;
      else if (path.includes('/academic/records/')) schema = record;
      else if (path.endsWith('/academic/profile'))
        schema = academicProfileSchema;
      else if (path.endsWith('/academic/analyses'))
        schema = object({
          status: { type: 'string', enum: ['insufficient_data'] },
          recordCount: { type: 'integer' },
          missing: array(string),
          findings: array(string),
          message: string,
        });
      else if (path.endsWith('/registration-plans/preview'))
        schema = validation;
      else if (path.endsWith('/registration-plans/{id}/confirmation-impact'))
        schema = object({
          planId: string,
          planTitle: string,
          scope: { type: 'string', enum: ['revoke', 'delete'] },
          groupId: nullableString,
          confirmedGroups: { type: 'integer' },
          calendarSeries: { type: 'integer' },
          removableSeries: { type: 'integer' },
          sharedSeries: { type: 'integer' },
          revision: string,
          requiresChoice: { type: 'boolean' },
          groups: array(
            object({
              id: string,
              parentClassCode: string,
              active: { type: 'boolean' },
              codes: array(string),
            }),
          ),
          sections: array(object({ code: string, title: string })),
        });
      else if (path.endsWith('/revoke-confirmation'))
        schema = object({
          alreadyInactive: { type: 'boolean' },
          revokedGroups: { type: 'integer' },
          removedCalendarSeries: { type: 'integer' },
          keptCalendarSeries: { type: 'integer' },
          sharedCalendarSeries: { type: 'integer' },
          planDeleted: { type: 'boolean' },
        });
      else if (path.includes('/registration-plans'))
        schema = method === 'get' ? array(plan) : plan;
      else if (path.endsWith('/timetable-imports/capabilities'))
        schema = object({
          status: { type: 'string', enum: ['supported_sample'] },
          supportedFormats: array(string),
          periodMinutes: { type: 'integer', enum: [45] },
          periodStarts: array(string),
          timezone: string,
          maxBytes: { type: 'integer' },
          message: string,
        });
      else if (path.endsWith('/timetable-imports/latest'))
        schema = { ...timetableImport, nullable: true };
      else if (path.endsWith('/timetable-imports')) schema = timetableImport;
      else if (
        path.includes('/timetable-imports/') &&
        path.endsWith('/preview')
      )
        schema = object({
          occurrences: array(
            object({
              id: string,
              code: string,
              date: day,
              start: string,
              end: string,
              location: string,
              meetingIndex: { type: 'integer' },
            }),
          ),
          conflicts: array(importConflict),
          unresolved: array(string),
          missingTheory: array(object({ code: string, theoryCode: string })),
          sectionValidation,
          conflictCheckComplete: { type: 'boolean' },
          registrationVerified: { type: 'boolean', enum: [false] },
        });
      else if (path.includes('/timetable-imports/') && path.endsWith('/apply'))
        schema = object({
          createdEvents: { type: 'integer' },
          selectedCodes: array(string),
          unresolved: array(string),
          conflictCount: { type: 'integer' },
          registrationVerified: { type: 'boolean', enum: [false] },
        });
      if (path.includes('/timetable-imports/') && path.endsWith('/schedule'))
        schema = object({
          occurrences: array(
            object({
              id: string,
              code: string,
              date: day,
              start: string,
              end: string,
              location: string,
              meetingIndex: { type: 'integer' },
            }),
          ),
        });
      else if (
        path.includes('/timetable-imports/') &&
        method === 'get' &&
        !path.endsWith('/capabilities') &&
        !path.endsWith('/latest')
      )
        schema = timetableImport;
      for (const [code, response] of Object.entries(operation.responses)) {
        if (
          response &&
          'description' in response &&
          ['200', '201'].includes(code) &&
          schema
        )
          response.content = { 'application/json': { schema } };
      }
    }
  return doc;
}
