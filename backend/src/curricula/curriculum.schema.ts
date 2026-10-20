import type { SchemaObject } from '@nestjs/swagger';
const text: SchemaObject = { type: 'string' },
  number: SchemaObject = { type: 'number', nullable: true };
const array = (items: SchemaObject): SchemaObject => ({ type: 'array', items });
const obj = (properties: Record<string, SchemaObject>): SchemaObject => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
});
const opaque: SchemaObject = {
  type: 'object',
  additionalProperties: true,
  nullable: true,
  description:
    'Source-specific structured rule; never automatically treated as verified completion.',
};
const source: SchemaObject = {
  ...obj({
    document: text,
    lineStart: { type: 'integer', nullable: true },
    lineEnd: { type: 'integer', nullable: true },
    excerpt: { type: 'string', nullable: true },
  }),
  nullable: true,
};
export const curriculumDetailSchema = obj({
  id: text,
  versionId: {
    type: 'string',
    description:
      'Immutable data revision ID, not a verified curriculum cohort/version.',
  },
  name: text,
  cohort: { type: 'integer', nullable: true },
  curriculumVersion: { type: 'string', nullable: true },
  verificationStatus: { type: 'string', enum: ['needs_review'] },
  declaredCredits: number,
  specializations: array(
    obj({
      id: text,
      name: text,
      required_credits: { type: 'number' },
      course_codes: array(text),
      seminar_course_codes: array(text),
      source,
    }),
  ),
  groups: array(
    obj({
      id: text,
      parentId: { type: 'string', nullable: true },
      name: text,
      credits: number,
      kind: text,
      source,
    }),
  ),
  courses: array(
    obj({
      code: text,
      name: text,
      credits: number,
      theory: number,
      practice: number,
      type: text,
      groupIds: array(text),
      sources: array(source),
    }),
  ),
  requirements: array(
    obj({
      id: text,
      type: text,
      groupId: { type: 'string', nullable: true },
      minimumCredits: number,
      description: { type: 'string', nullable: true },
      verificationStatus: text,
      eligibilityPolicy: opaque,
      detail: opaque,
      options: array(text),
      eligibleCourseCodes: { ...array(text), nullable: true },
      pathwayIds: { ...array(text), nullable: true },
      creditsRequired: number,
      creditCounting: { type: 'string', nullable: true },
      source,
    }),
  ),
  pathways: array({
    type: 'object',
    required: [
      'pathway_id',
      'label',
      'group_id',
      'required_course_codes',
      'choose_courses',
      'credits_required',
      'source',
      'verification_status',
    ],
    properties: {
      pathway_id: text,
      label: text,
      group_id: text,
      required_course_codes: array(text),
      choose_courses: opaque,
      credits_required: number,
      conditions: array(opaque),
      source,
      verification_status: text,
    },
  }),
  companions: array(
    obj({
      group_id: text,
      course_codes: array(text),
      credits: { type: 'number' },
      role: text,
    }),
  ),
  issues: array(obj({ id: text, title: text, description: text })),
  graduationEligibility: { type: 'string', enum: ['unverified'] },
});
export const curriculumSelectionSchema = obj({
  revision: { type: 'integer', minimum: 0 },
  selection: {
    ...obj({
      curriculumId: text,
      versionId: text,
      specializationId: text,
      pathwayId: text,
      seminarCourseCodes: array(text),
      allocations: array(obj({ courseCode: text, groupId: text })),
    }),
    nullable: true,
  },
  assessment: {
    ...obj({
      seminarCredits: number,
      seminarCreditRequirement: number,
      seminarCreditState: {
        type: 'string',
        enum: [
          'not_applicable',
          'unknown',
          'insufficient',
          'credit_amount_met',
        ],
      },
      requiresReview: { type: 'boolean' },
      graduationEligibility: { type: 'string', enum: ['unverified'] },
    }),
    nullable: true,
  },
});
