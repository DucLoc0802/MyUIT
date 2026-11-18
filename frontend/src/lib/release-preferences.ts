export const RELEASE_PREFERENCES_KEY = 'myuit:release-notes:v1';
export const RELEASE_SESSION_KEY = 'myuit:release-notes:session:v1';
export interface ReleasePreferences {
  version: 1;
  suppressed: string[];
}
export function parseReleasePreferences(
  raw: string | null,
): ReleasePreferences {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (
      value &&
      typeof value === 'object' &&
      'version' in value &&
      value.version === 1 &&
      'suppressed' in value &&
      Array.isArray(value.suppressed)
    )
      return {
        version: 1,
        suppressed: [
          ...new Set(
            value.suppressed.filter(
              (id): id is string =>
                typeof id === 'string' && id.length > 0 && id.length <= 120,
            ),
          ),
        ].slice(-50),
      };
  } catch {
    /* A malformed non-critical preference is treated as absent. */
  }
  return { version: 1, suppressed: [] };
}
export function releasePreferencesAfterDismiss(
  preferences: ReleasePreferences,
  id: string,
  suppress: boolean,
): ReleasePreferences {
  return {
    version: 1,
    suppressed: [
      ...preferences.suppressed.filter((other) => other !== id),
      ...(suppress ? [id] : []),
    ].slice(-50),
  };
}
export function shouldAnnounceRelease(
  id: string,
  preferences: ReleasePreferences,
  sessionDismissed: readonly string[],
) {
  return !preferences.suppressed.includes(id) && !sessionDismissed.includes(id);
}
export function parseReleaseSession(raw: string | null): string[] {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed
          .filter(
            (id): id is string => typeof id === 'string' && id.length <= 120,
          )
          .slice(-50)
      : [];
  } catch {
    return [];
  }
}
