import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE_POLICIES, ROOT_METADATA, SITE_NAME } from './seo-config.ts';
import robots from '../app/robots.ts';
import sitemap from '../app/sitemap.ts';

test('Technical SEO - robots.txt allows public crawling and declares sitemap', () => {
  const result = robots();
  assert.equal(result.sitemap, 'https://myuit.vercel.app/sitemap.xml');
  const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
  assert.ok(rules);
  assert.equal(rules.userAgent, '*');
  assert.equal(rules.allow, '/');
});

test('Technical SEO - sitemap.xml generates only valid public indexable URLs', () => {
  const items = sitemap();
  assert.ok(items.length >= 6, 'Sitemap should contain at least 6 canonical routes');

  for (const item of items) {
    assert.ok(item.url.startsWith('https://myuit.vercel.app'), `URL must start with canonical domain: ${item.url}`);
    assert.ok(!item.url.includes('localhost'), `Sitemap cannot contain localhost: ${item.url}`);
    assert.ok(!item.url.includes('/settings'), `Private /settings cannot be in sitemap: ${item.url}`);
    assert.ok(!item.url.includes('/login'), `Utility /login cannot be in sitemap: ${item.url}`);
    assert.ok(!item.url.includes('/register'), `Utility /register cannot be in sitemap: ${item.url}`);
    assert.ok(!item.url.includes('/calendar'), `Personal /calendar cannot be in sitemap: ${item.url}`);
  }

  const urls = items.map((i) => i.url);
  assert.ok(urls.includes('https://myuit.vercel.app'), 'Root must be in sitemap');
  assert.ok(urls.includes('https://myuit.vercel.app/registration-plans'), 'Registration planner must be in sitemap');
  assert.ok(urls.includes('https://myuit.vercel.app/courses'), 'Courses catalog must be in sitemap');
  assert.ok(urls.includes('https://myuit.vercel.app/academic'), 'Academic planner must be in sitemap');
  assert.ok(urls.includes('https://myuit.vercel.app/goals'), 'Goals overview must be in sitemap');
  assert.ok(urls.includes('https://myuit.vercel.app/study-resources'), 'Study resources must be in sitemap');
});

test('Technical SEO - root layout metadata is indexable and provides Open Graph', () => {
  assert.equal(ROOT_METADATA.metadataBase?.toString(), 'https://myuit.vercel.app/');
  const robotsSetting = ROOT_METADATA.robots;
  if (typeof robotsSetting === 'object' && robotsSetting !== null) {
    assert.notEqual(robotsSetting.index, false, 'Root layout must not set global noindex');
  }
  assert.equal(ROOT_METADATA.applicationName, SITE_NAME);
  const title = ROOT_METADATA.title;
  if (typeof title === 'object' && title !== null && 'default' in title) {
    assert.ok(title.default.includes('MyUIT'), 'Title default must include MyUIT');
  }
  const og = ROOT_METADATA.openGraph;
  if (typeof og === 'object' && og !== null) {
    assert.equal(og.locale, 'vi_VN');
    if ('type' in og) {
      assert.equal(og.type, 'website');
    }
  }
});

test('Technical SEO - route policies strictly separate public indexable and private data', () => {
  const publicRoutes = ROUTE_POLICIES.filter((r) => r.policy === 'PUBLIC_INDEXABLE');
  const privateRoutes = ROUTE_POLICIES.filter((r) => r.policy === 'PRIVATE_NOINDEX');
  const utilityRoutes = ROUTE_POLICIES.filter((r) => r.policy === 'UTILITY_NOINDEX');

  assert.ok(publicRoutes.length >= 6);
  assert.ok(privateRoutes.some((r) => r.path === '/calendar'), 'Calendar must be private');
  assert.ok(privateRoutes.some((r) => r.path === '/settings'), 'Settings must be private');
  assert.ok(utilityRoutes.some((r) => r.path === '/login'), 'Login must be utility');
  assert.ok(utilityRoutes.some((r) => r.path === '/register'), 'Register must be utility');

  for (const route of publicRoutes) {
    assert.ok(route.title.length > 5, `Public route ${route.path} must have a descriptive title`);
    assert.ok(route.description && route.description.length > 10, `Public route ${route.path} must have a description`);
  }
});
