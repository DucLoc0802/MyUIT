import { SchemaObject } from '@nestjs/swagger';
import { catalogCourseSchema } from '../course-catalog/catalog.schema';
const text: SchemaObject = { type: 'string' };
const integer: SchemaObject = { type: 'integer' };
const array = (items: SchemaObject): SchemaObject => ({ type: 'array', items });
const obj = (properties: Record<string, SchemaObject>): SchemaObject => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
export const profileSelectionSchema = obj({
  universityId: text,
  majorId: text,
  admissionYear: integer,
  trainingModeId: text,
  specializationId: text,
  programId: text,
  currentSemesterId: text,
});
export const academicProfileSchema = obj({
  profile: { type: 'object', nullable: true, additionalProperties: true },
  selection: profileSelectionSchema,
  revision: text,
  needsReconciliation: { type: 'boolean' },
  verified: { type: 'boolean', enum: [false] },
});
const program = obj({
  id: text,
  universityId: text,
  majorId: text,
  admissionYear: integer,
  trainingModeId: text,
  specializationId: { type: 'string', nullable: true },
  label: text,
  curriculumVersion: text,
  coverage: text,
  creditRequirements: array(text),
});
export const academicOptionsSchema = obj({
  version: integer,
  university: obj({ id: text, name: text }),
  trainingModes: array(obj({ id: text, name: text })),
  majors: array(obj({ id: text, name: text, verifiedCohorts: array(integer) })),
  specializations: array(
    obj({
      id: text,
      name: text,
      majorId: text,
      admissionYears: array(integer),
    }),
  ),
  programs: array(program),
  today: { type: 'string', format: 'date' },
  timezone: text,
  admissionYears: array(integer),
});
export const academicCurriculumSchema = obj({
  program: { ...program, nullable: true },
  courses: array(catalogCourseSchema),
  state: {
    type: 'string',
    enum: [
      'missing-profile',
      'legacy-profile',
      'unavailable',
      'common-only',
      'available',
    ],
  },
});
