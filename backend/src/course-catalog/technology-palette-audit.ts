import {
  contrastRatio,
  resolveTechnology,
  technologyColors,
} from './technology-taxonomy';

export function auditProposedPalette(value: unknown, names: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Expected proposed palette object');
  const palette = value as Record<string, unknown>;
  const entries = Object.entries(palette).map(([name, value]) => {
    if (!value || typeof value !== 'object')
      throw new Error(`Invalid palette entry ${name}`);
    const entry = value as Record<string, unknown>;
    for (const field of [
      'light_background',
      'light_foreground',
      'light_border',
      'dark_background',
      'dark_foreground',
      'dark_border',
    ])
      if (
        typeof entry[field] !== 'string' ||
        !/^#[\da-f]{6}$/i.test(entry[field])
      )
        throw new Error(`Invalid color ${name}/${field}`);
    const calculatedLight = contrastRatio(
      String(entry.light_background),
      String(entry.light_foreground),
    );
    const calculatedDark = contrastRatio(
      String(entry.dark_background),
      String(entry.dark_foreground),
    );
    const colors = technologyColors(resolveTechnology(name)?.id ?? 'unknown');
    return {
      name,
      proposed: entry,
      calculatedLight,
      calculatedDark,
      solid: colors,
      solidLightContrast: contrastRatio(
        colors.lightBackground,
        colors.lightForeground,
      ),
      solidDarkContrast: contrastRatio(
        colors.darkBackground,
        colors.darkForeground,
      ),
      claimDiscrepancy:
        Math.abs(Number(entry.contrast_light_text) - calculatedLight) > 0.11 ||
        Math.abs(Number(entry.contrast_dark_text) - calculatedDark) > 0.11,
    };
  });
  return {
    proposedEntries: entries.length,
    missingProposedEntries: [
      ...new Set(names.filter((name) => !(name in palette))),
    ].sort(),
    entries,
    allFinalSolidTextPass: entries.every(
      (e) => Math.min(e.solidLightContrast, e.solidDarkContrast) >= 4.5,
    ),
  };
}
