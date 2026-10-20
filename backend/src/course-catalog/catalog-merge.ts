import { parseCatalog, type CatalogDataset } from './catalog.rules';

// Missing metadata may be enriched. Conflicting known values require human review.
export function mergeCatalog(base: CatalogDataset, incoming: CatalogDataset) {
  const dataset = structuredClone(base);
  const conflicts: { code: string; field: string }[] = [];
  const canonical = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(canonical)
      : value && typeof value === 'object'
        ? Object.fromEntries(
            Object.entries(value)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([key, item]) => [key, canonical(item)]),
          )
        : value;
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
  for (const program of incoming.programs) {
    const old = dataset.programs.find((p) => p.id === program.id);
    if (!old) dataset.programs.push(structuredClone(program));
    else if (!same(old, program))
      throw new Error(`Program ${program.id} conflicts with the base catalog`);
  }
  for (const course of incoming.courses) {
    const old = dataset.courses.find((c) => c.code === course.code);
    if (!old) {
      dataset.courses.push(structuredClone(course));
      continue;
    }
    if (old.name !== course.name)
      conflicts.push({ code: course.code, field: 'name' });
    if (course.description !== null) {
      if (old.description === null) {
        old.description = course.description;
        old.descriptionSource =
          course.descriptionSource ?? course.sourceReference;
      } else if (old.description !== course.description)
        conflicts.push({ code: course.code, field: 'description' });
    }
    if (course.credits !== null) {
      if (old.credits === null) {
        old.credits = course.credits;
        old.creditsSource = course.creditsSource;
      } else if (old.credits !== course.credits)
        conflicts.push({ code: course.code, field: 'credits' });
    }
    for (const classification of course.classifications) {
      const previous = old.classifications.find(
        (c) => c.programId === classification.programId,
      );
      if (!previous) old.classifications.push(structuredClone(classification));
      else {
        const fields = [
          'knowledgeGroup',
          'requirementType',
          'credits',
          'specializationId',
          'recommendedSemester',
          'electiveGroup',
        ] as const;
        const patch: Record<string, unknown> = {};
        for (const field of fields) {
          if (classification[field] == null) continue;
          if (previous[field] == null) patch[field] = classification[field];
          else if (!same(previous[field], classification[field]))
            conflicts.push({
              code: course.code,
              field: `${classification.programId}.${field}`,
            });
        }
        if (Object.keys(patch).length) {
          Object.assign(previous, patch);
          previous.sourceReference = [
            ...new Set([
              previous.sourceReference,
              classification.sourceReference,
            ]),
          ].join('; ');
        }
      }
    }
    for (const requirement of course.requirements) {
      const previous = old.requirements.find(
        (r) =>
          r.programId === requirement.programId && r.type === requirement.type,
      );
      if (!previous) old.requirements.push(structuredClone(requirement));
      else if (
        previous.status !== requirement.status ||
        !same(previous.courseCodes, requirement.courseCodes)
      )
        conflicts.push({
          code: course.code,
          field: `${requirement.programId}.${requirement.type}`,
        });
    }
  }
  return { dataset: parseCatalog(dataset), conflicts };
}
