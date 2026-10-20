import { SchemaObject } from '@nestjs/swagger';
const text: SchemaObject = { type: 'string' };
const nullableText: SchemaObject = { type: 'string', nullable: true };
const strings: SchemaObject = { type: 'array', items: text };
const obj = (properties: Record<string, SchemaObject>): SchemaObject => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
export const catalogCourseSchema = obj({
  code: text,
  name: text,
  description: nullableText,
  credits: { type: 'number', nullable: true },
  technologies: {
    type: 'array',
    description:
      'Only explicitly approved, source-validated technology labels; never required tools',
    items: obj({ id: text, name: text }),
  },
  classifications: {
    type: 'array',
    items: {
      ...obj({
        programId: text,
        knowledgeGroup: nullableText,
        requirementType: {
          type: 'string',
          nullable: true,
          enum: ['required', 'elective', 'optional', null],
        },
        credits: { type: 'number', nullable: true },
        specializationId: nullableText,
        recommendedSemester: { type: 'integer', nullable: true },
        electiveGroup: nullableText,
        knowledgeGroups: strings,
        specializations: {
          type: 'array',
          items: obj({
            id: text,
            name: text,
            requirementType: {
              type: 'string',
              nullable: true,
              enum: ['required', 'elective', 'optional', null],
            },
          }),
        },
      }),
      required: ['programId', 'knowledgeGroup', 'requirementType'],
    },
  },
  requirements: {
    type: 'array',
    items: obj({
      programId: text,
      type: { type: 'string', enum: ['prerequisite', 'prior', 'corequisite'] },
      status: { type: 'string', enum: ['none', 'known'] },
      courseCodes: strings,
    }),
  },
});
// Additive optional response field: older curriculum clients may omit technology labels.
catalogCourseSchema.required = catalogCourseSchema.required?.filter(
  (key) => key !== 'technologies',
);
export const catalogOptionsSchema = obj({
  programs: {
    type: 'array',
    items: obj({
      id: text,
      major: text,
      curriculumVersion: text,
      knowledgeGroups: strings,
    }),
  },
  recommendedProgramId: nullableText,
});
export const catalogResultSchema = obj({
  items: { type: 'array', items: catalogCourseSchema },
  total: { type: 'integer' },
  catalogCount: { type: 'integer' },
  page: { type: 'integer' },
  pageSize: { type: 'integer' },
  contextRequired: { type: 'boolean' },
});
