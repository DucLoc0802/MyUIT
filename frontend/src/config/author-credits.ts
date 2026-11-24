type Author = {
  username: string;
  githubUrl: string;
  roles: readonly [string, string];
};

export const authorCredits: {
  authors: readonly [Author, Author];
  contactEmail: string;
} = {
  authors: [
    {
      username: 'DucLoc0802',
      githubUrl: 'https://github.com/DucLoc0802',
      roles: ['UI/UX', 'Web Developer'],
    },
    {
      username: 'helitoo',
      githubUrl: 'https://github.com/helitoo',
      roles: ['Designer', 'Web Developer'],
    },
  ],
  contactEmail: 'ducloc0802.dev@gmail.com',
};

export function authorContactHref(email: string | null) {
  if (!email || !/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)) return null;
  const recipient = encodeURIComponent(email).replace('%40', '@');
  return `mailto:${recipient}?subject=${encodeURIComponent('Góp ý về MyUIT')}`;
}
