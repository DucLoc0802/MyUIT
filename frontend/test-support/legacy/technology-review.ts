import { createHash } from 'node:crypto';
import { parseSummaries, type SummaryRecord } from './summary-import.ts';
import {
  resolveTechnology,
  type PublishedTechnology,
} from './technology-taxonomy.ts';

export const digest = (text: string) =>
  createHash('sha256').update(text).digest('hex');
export interface Proposal {
  technology: string;
  evidence_level: string;
  evidence_excerpt: string;
  reason: string;
  confidence: string;
  review_status: string;
}
export interface Candidate extends Proposal {
  id: string;
  courseCode: string;
  courseName: string;
  technologyId: string | null;
  sourceId: string;
  sourceDigest: string;
  descriptionDigest: string;
  issues: string[];
}
export interface Decision {
  candidateId: string;
  status: 'approved' | 'rejected' | 'pending';
  reviewer: string;
  reviewedAt: string;
  reason: string;
  relevance: 'primary' | 'emphasized' | 'supporting' | 'example';
  priority: number;
  acknowledgedIssues: string[];
  supersedes?: string;
}
export interface ApprovedRelationship {
  candidate: Candidate;
  decision: Decision;
}
export interface ApprovedMapping {
  version: 1;
  relationships: ApprovedRelationship[];
}

const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Expected an object');
  return value as Record<string, unknown>;
};
const text = (value: unknown, max = 2000) => {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > max ||
    value.includes('\ufffd')
  )
    throw new Error('Invalid bounded text');
  return value;
};
const array = (value: unknown): unknown[] => {
  if (!Array.isArray(value) || value.length > 10000)
    throw new Error('Expected bounded array');
  return value;
};
const nfc = (value: string) => value.normalize('NFC');
const candidateIdentity = (c: Omit<Candidate, 'id' | 'issues'>) =>
  digest(
    JSON.stringify([
      c.courseCode,
      c.courseName,
      c.technology,
      c.evidence_level,
      c.evidence_excerpt,
      c.reason,
      c.confidence,
      c.review_status,
      c.technologyId,
      c.sourceId,
      c.sourceDigest,
      c.descriptionDigest,
    ]),
  );
const pattern = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function mention(technologyId: string, excerpt: string) {
  const technology = resolveTechnology(technologyId)!;
  return [technology.name, ...technology.aliases].some((name) =>
    new RegExp(
      `(?<![\\p{L}\\p{N}_])${pattern(name)}(?![\\p{L}\\p{N}_+#])`,
      'iu',
    ).test(nfc(excerpt)),
  );
}
export function reviewIssues(candidate: Proposal, summary: string) {
  const technology = resolveTechnology(candidate.technology);
  const issues: string[] = [];
  if (!nfc(summary).includes(nfc(candidate.evidence_excerpt)))
    issues.push('excerpt-not-in-course');
  if (!technology) issues.push('unknown-technology');
  else if (!mention(technology.id, candidate.evidence_excerpt))
    issues.push('technology-not-explicit-in-excerpt');
  if (candidate.evidence_level !== 'EXPLICIT')
    issues.push('non-explicit-evidence');
  if (!['PROPOSED_EXPLICIT', 'NEEDS_REVIEW'].includes(candidate.review_status))
    issues.push('unknown-proposal-status');
  if (!['HIGH', 'MEDIUM', 'LOW'].includes(candidate.confidence))
    issues.push('unknown-confidence');
  if (candidate.review_status === 'NEEDS_REVIEW')
    issues.push('proposal-needs-review');
  if (candidate.confidence !== 'HIGH') issues.push('non-high-confidence');
  if (
    technology &&
    ['c', 'cpp'].includes(technology.id) &&
    /C\s*\/\s*C\+\+/i.test(candidate.evidence_excerpt)
  )
    issues.push('combined-c-cpp');
  if (
    technology?.id === 'java' &&
    /J2EE|Java\s+EE|Java Enterprise/i.test(candidate.evidence_excerpt)
  )
    issues.push('java-enterprise-context');
  if (technology?.id === 'odoo' && /\bOdo\b/.test(candidate.evidence_excerpt))
    issues.push('source-spells-odo');
  if (
    technology?.id === 'directx' &&
    /Direct3D/i.test(candidate.evidence_excerpt)
  )
    issues.push('direct3d-is-not-directx');
  if (technology?.id === 'html' && /XHTML/i.test(candidate.evidence_excerpt))
    issues.push('xhtml-is-not-html');
  if (technology?.id === 'cisco') issues.push('vendor-not-specific-product');
  if (
    technology?.id === 'sql-server' &&
    /SQL Server\s+hoặc\s+MySQL/i.test(summary)
  )
    issues.push('alternative-technology-in-source');
  return issues;
}
export function prepareReview(
  mapping: unknown,
  source: string,
  expected = 401,
) {
  const summaries = parseSummaries(source, expected);
  const rows = array(mapping);
  const candidates: Candidate[] = [];
  const courseCodes = new Set<string>();
  const sourceDigest = digest(source);
  const nameConflicts: string[] = [];
  const missingCourses: string[] = [];
  let coursesWithCandidates = 0,
    proposedCourses = 0,
    reviewOnlyCourses = 0;
  for (const value of rows) {
    const row = object(value);
    const code = text(row.course_code, 40).trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(code) || courseCodes.has(code))
      throw new Error(`Invalid/duplicate course code ${code}`);
    courseCodes.add(code);
    const name = text(row.course_name, 200);
    const summary = summaries.find((s) => s.code === code);
    if (!summary) missingCourses.push(code);
    if (summary && nfc(summary.name) !== nfc(name)) nameConflicts.push(code);
    const proposals = array(row.technologies).map((v): Proposal => {
      const p = object(v);
      return {
        technology: text(p.technology, 100),
        evidence_level: text(p.evidence_level, 40),
        evidence_excerpt: text(p.evidence_excerpt),
        reason: text(p.reason),
        confidence: text(p.confidence, 40),
        review_status: text(p.review_status, 40),
      };
    });
    if (proposals.length) coursesWithCandidates++;
    if (proposals.some((p) => p.review_status === 'PROPOSED_EXPLICIT'))
      proposedCourses++;
    if (
      proposals.length &&
      proposals.every((p) => p.review_status === 'NEEDS_REVIEW')
    )
      reviewOnlyCourses++;
    const identities = new Set<string>();
    for (const proposal of proposals) {
      const technologyId = resolveTechnology(proposal.technology)?.id ?? null;
      const identity = technologyId ?? proposal.technology;
      if (identities.has(identity))
        throw new Error(`Duplicate relationship ${code}/${identity}`);
      identities.add(identity);
      const descriptionDigest = digest(nfc(summary?.description ?? ''));
      const item = {
        ...proposal,
        courseCode: code,
        courseName: name,
        technologyId,
        sourceId: 'owner-course-summaries-2026-10-20',
        sourceDigest,
        descriptionDigest,
      };
      candidates.push({
        ...item,
        id: candidateIdentity(item),
        issues: summary
          ? reviewIssues(proposal, summary.description)
          : ['missing-source-course'],
      });
    }
  }
  const missingMappingCourses = summaries
    .filter((s) => !courseCodes.has(s.code))
    .map((s) => s.code);
  const explicit = (confidence: string) =>
    candidates.filter(
      (c) =>
        c.evidence_level === 'EXPLICIT' &&
        c.confidence === confidence &&
        c.review_status === 'PROPOSED_EXPLICIT',
    ).length;
  return {
    version: 1 as const,
    courseCodes: [...courseCodes],
    candidates,
    report: {
      records: rows.length,
      uniqueCourseCodes: courseCodes.size,
      sourceRecords: summaries.length,
      coursesWithCandidates,
      proposedCourses,
      reviewOnlyCourses,
      emptyCourses: rows.length - coursesWithCandidates,
      relationships: candidates.length,
      explicitHighProposed: explicit('HIGH'),
      explicitMediumProposed: explicit('MEDIUM'),
      needsReview: candidates.filter((c) => c.review_status === 'NEEDS_REVIEW')
        .length,
      nameConflicts,
      missingCourses,
      missingMappingCourses,
      unverifiableExcerpts: candidates
        .filter((c) => c.issues.includes('excerpt-not-in-course'))
        .map((c) => ({ courseCode: c.courseCode, technology: c.technology })),
      unknownTechnologies: [
        ...new Set(
          candidates.filter((c) => !c.technologyId).map((c) => c.technology),
        ),
      ],
      published: 0,
      duplicateRelationships: [],
    },
  };
}
export function parseDecisions(value: unknown): Decision[] {
  const decisions = array(value).map((v) => {
    const r = object(v);
    const candidateId = text(r.candidateId, 64);
    if (
      !/^[a-f\d]{64}$/.test(candidateId) ||
      !['approved', 'rejected', 'pending'].includes(String(r.status)) ||
      !['primary', 'emphasized', 'supporting', 'example'].includes(
        String(r.relevance),
      ) ||
      !Number.isInteger(r.priority) ||
      Number(r.priority) < 0 ||
      Number(r.priority) > 100
    )
      throw new Error('Invalid review decision');
    const reviewedAt = text(r.reviewedAt, 40);
    if (
      !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(reviewedAt) ||
      !Number.isFinite(Date.parse(reviewedAt))
    )
      throw new Error('Review timestamp needs explicit timezone');
    return {
      candidateId,
      status: r.status as Decision['status'],
      reviewer: text(r.reviewer, 200),
      reviewedAt,
      reason: text(r.reason),
      relevance: r.relevance as Decision['relevance'],
      priority: Number(r.priority),
      acknowledgedIssues: array(r.acknowledgedIssues).map((s) => text(s, 100)),
      ...(r.supersedes ? { supersedes: text(r.supersedes, 64) } : {}),
    };
  });
  if (new Set(decisions.map((d) => d.candidateId)).size !== decisions.length)
    throw new Error('Duplicate review decisions');
  return decisions;
}
const blocking = new Set([
  'unknown-proposal-status',
  'unknown-confidence',
  'excerpt-not-in-course',
  'unknown-technology',
  'technology-not-explicit-in-excerpt',
  'non-explicit-evidence',
  'missing-source-course',
]);
export function eligible(candidate: Candidate, decision: Decision) {
  return (
    decision.candidateId === candidate.id &&
    decision.status === 'approved' &&
    !!resolveTechnology(candidate.technologyId ?? '')?.active &&
    candidate.issues.every(
      (issue) =>
        !blocking.has(issue) && decision.acknowledgedIssues.includes(issue),
    )
  );
}
export function validateApproved(value: unknown): ApprovedMapping {
  const root = object(value);
  if (root.version !== 1) throw new Error('Unknown technology mapping version');
  const relationships = array(root.relationships).map((v) => {
    const r = object(v),
      c = object(r.candidate);
    const candidate = c as unknown as Candidate;
    for (const key of [
      'id',
      'courseCode',
      'courseName',
      'technology',
      'technologyId',
      'sourceId',
      'sourceDigest',
      'descriptionDigest',
      'evidence_level',
      'evidence_excerpt',
      'reason',
      'confidence',
      'review_status',
    ] as const)
      text(candidate[key]);
    if (
      !/^[a-f\d]{64}$/.test(candidate.id) ||
      !/^[a-f\d]{64}$/.test(candidate.descriptionDigest)
    )
      throw new Error('Invalid evidence digest');
    candidate.issues = array(c.issues).map((s) => text(s, 100));
    if (
      candidateIdentity(candidate) !== candidate.id ||
      resolveTechnology(candidate.technology)?.id !== candidate.technologyId
    )
      throw new Error('Candidate identity or canonical technology mismatch');
    const decision = parseDecisions([r.decision])[0]!;
    if (!eligible(candidate, decision))
      throw new Error(
        'Unapproved or unresolved relationship in published file',
      );
    return { candidate, decision };
  });
  if (
    new Set(
      relationships.map(
        (r) => `${r.candidate.courseCode}/${r.candidate.technologyId}`,
      ),
    ).size !== relationships.length
  )
    throw new Error('Duplicate published relationship');
  return { version: 1, relationships };
}
export function publicTechnologies(
  code: string,
  description: string | null,
  mapping: ApprovedMapping,
): PublishedTechnology[] {
  const rank = { primary: 0, emphasized: 1, supporting: 2, example: 3 };
  return mapping.relationships
    .filter(
      ({ candidate, decision }) =>
        candidate.courseCode === code &&
        description !== null &&
        candidate.descriptionDigest === digest(nfc(description)) &&
        eligible(
          { ...candidate, issues: reviewIssues(candidate, description) },
          decision,
        ),
    )
    .sort(
      (a, b) =>
        rank[a.decision.relevance] - rank[b.decision.relevance] ||
        a.decision.priority - b.decision.priority ||
        a.candidate.technologyId!.localeCompare(b.candidate.technologyId!),
    )
    .map(({ candidate }) => {
      const technology = resolveTechnology(candidate.technologyId!)!;
      return { id: technology.id, name: technology.name };
    });
}
export function mergeApproved(
  current: ApprovedMapping,
  candidates: Candidate[],
  decisions: Decision[],
  courses: Pick<SummaryRecord, 'code' | 'description'>[],
) {
  const next = structuredClone(current);
  const conflicts: string[] = [];
  let inserted = 0,
    updated = 0,
    unchanged = 0,
    revoked = 0;
  for (const decision of decisions) {
    const candidate =
      candidates.find((c) => c.id === decision.candidateId) ??
      (decision.status === 'rejected'
        ? current.relationships.find(
            (r) => r.candidate.id === decision.candidateId,
          )?.candidate
        : undefined);
    if (!candidate) {
      conflicts.push(`Unknown candidate ${decision.candidateId}`);
      continue;
    }
    const index = next.relationships.findIndex(
      (r) =>
        r.candidate.courseCode === candidate.courseCode &&
        r.candidate.technologyId === candidate.technologyId,
    );
    const previous = next.relationships[index];
    if (
      previous &&
      previous.candidate.id !== candidate.id &&
      decision.supersedes !== previous.candidate.id
    ) {
      conflicts.push(
        `Existing approval ${candidate.courseCode}/${candidate.technologyId} needs explicit supersedes`,
      );
      continue;
    }
    if (decision.status === 'rejected') {
      if (previous) {
        next.relationships.splice(index, 1);
        revoked++;
      }
      continue;
    }
    if (decision.status !== 'approved') continue;
    const course = courses.find((c) => c.code === candidate.courseCode);
    if (
      !course ||
      digest(nfc(course.description)) !== candidate.descriptionDigest ||
      !eligible(
        { ...candidate, issues: reviewIssues(candidate, course.description) },
        decision,
      )
    ) {
      conflicts.push(
        `Unresolved evidence/decision ${candidate.courseCode}/${candidate.technology}`,
      );
      continue;
    }
    const item = { candidate, decision };
    if (!previous) {
      next.relationships.push(item);
      inserted++;
    } else if (JSON.stringify(previous) === JSON.stringify(item)) unchanged++;
    else {
      next.relationships[index] = item;
      updated++;
    }
  }
  return {
    mapping: validateApproved(next),
    report: {
      inserted,
      updated,
      unchanged,
      revoked,
      conflicts,
      relationshipsEligible: inserted + updated + unchanged,
      relationshipsPending: candidates.filter(
        (c) =>
          !decisions.some(
            (d) => d.candidateId === c.id && d.status !== 'pending',
          ),
      ).length,
    },
  };
}
