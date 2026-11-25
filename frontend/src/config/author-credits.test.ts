import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authorContactHref, authorCredits } from './author-credits.ts';

test('author introduction has two curated entries and only a valid configured mailto', () => {
  assert.equal(authorCredits.authors.length, 2);
  assert.equal(
    authorCredits.authors[0].githubUrl,
    'https://github.com/DucLoc0802',
  );
  assert.equal(
    authorCredits.authors[1].githubUrl,
    'https://github.com/helitoo',
  );
  assert.equal(authorCredits.contactEmail, 'ducloc0802.dev@gmail.com');
  assert.equal(authorContactHref(null), null);
  assert.equal(authorContactHref('a@example.com?bcc=other@example.com'), null);
  const url = new URL(authorContactHref('feedback+myuit@example.com')!);
  assert.equal(url.protocol, 'mailto:');
  assert.equal(decodeURIComponent(url.pathname), 'feedback+myuit@example.com');
  assert.equal(url.searchParams.get('subject'), 'Góp ý về MyUIT');
});
