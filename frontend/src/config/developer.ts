// Replace this explicit placeholder with the owner's approved attribution.
// Leave optional URLs empty until the owner provides them.
export const developerAttribution = {
  ownerName: 'DuckLock',
  githubUrl: '',
  portfolioUrl: '',
};
export function attributionUrl(value: string) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
