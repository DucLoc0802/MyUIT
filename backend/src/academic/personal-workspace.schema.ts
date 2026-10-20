import { SchemaObject } from '@nestjs/swagger';
export const workspaceSchema: SchemaObject = {
  type: 'object',
  required: ['revision', 'plan', 'preferences', 'calculation'],
  properties: {
    revision: { type: 'integer', minimum: 0 },
    plan: {
      type: 'object',
      required: ['version', 'semesterCount', 'target', 'attempts'],
      properties: {
        version: { type: 'integer', enum: [1] },
        semesterCount: {
          type: 'integer',
          minimum: 2,
          maximum: 40,
          multipleOf: 2,
        },
        target: { type: 'number', nullable: true, minimum: 0, maximum: 10 },
        attempts: {
          type: 'array',
          maxItems: 1000,
          items: {
            type: 'object',
            required: [
              'id',
              'courseCode',
              'courseName',
              'semester',
              'credits',
              'actual',
              'expected',
              'kind',
              'result',
              'attemptType',
              'lectureCredits',
              'practiceCredits',
              'catalogCode',
              'programId',
            ],
            properties: {
              id: { type: 'string' },
              courseCode: { type: 'string' },
              courseName: { type: 'string' },
              semester: { type: 'integer', minimum: 1 },
              credits: { type: 'number', minimum: 0, maximum: 100 },
              lectureCredits: { type: 'number', nullable: true },
              practiceCredits: { type: 'number', nullable: true },
              actual: {
                type: 'number',
                minimum: 0,
                maximum: 10,
                multipleOf: 0.1,
                nullable: true,
              },
              expected: {
                type: 'number',
                minimum: 0,
                maximum: 10,
                multipleOf: 0.1,
                nullable: true,
              },
              kind: { type: 'string', enum: ['numeric', 'conditional'] },
              result: { type: 'string', enum: ['unknown', 'passed', 'failed'] },
              attemptType: {
                type: 'string',
                enum: ['initial', 'retake', 'improvement'],
              },
              catalogCode: { type: 'string', nullable: true },
              programId: { type: 'string', nullable: true },
            },
          },
        },
      },
    },
    preferences: {
      type: 'object',
      required: [
        'calendarReminder',
        'goalReminder',
        'deadlineReminder',
        'reducedMotion',
      ],
      properties: Object.fromEntries(
        [
          'calendarReminder',
          'goalReminder',
          'deadlineReminder',
          'reducedMotion',
        ].map((k) => [k, { type: 'boolean' }]),
      ),
    },
    calculation: {
      type: 'object',
      required: [
        'actual',
        'projected',
        'terms',
        'incomplete',
        'requiredAverage',
        'targetReached',
      ],
      properties: {
        ...Object.fromEntries(
          ['actual', 'projected'].map((key) => [
            key,
            {
              type: 'object',
              required: [
                'semesterAverage',
                'generalAverage',
                'cumulativeAverage',
                'earnedCredits',
                'conflict',
              ],
              properties: {
                semesterAverage: { type: 'number', nullable: true },
                generalAverage: { type: 'number', nullable: true },
                cumulativeAverage: { type: 'number', nullable: true },
                earnedCredits: { type: 'number', nullable: true },
                conflict: { type: 'boolean' },
              },
            },
          ]),
        ),
        terms: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'semester',
              'actual',
              'projected',
              'cumulative',
              'projectedCumulative',
            ],
            properties: {
              semester: { type: 'integer' },
              actual: { type: 'number', nullable: true },
              projected: { type: 'number', nullable: true },
              cumulative: { type: 'number', nullable: true },
              projectedCumulative: { type: 'number', nullable: true },
            },
          },
        },
        incomplete: { type: 'boolean' },
        requiredAverage: { type: 'number', nullable: true },
        targetReached: { type: 'boolean', nullable: true },
      },
      description:
        'Disclosed owner-rule simulation. Empty conditional credits mean unknown, and conflicting repeated credits block cumulative metrics.',
    },
  },
};
