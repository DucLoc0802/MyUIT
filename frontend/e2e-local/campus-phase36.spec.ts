import { expect, test, type Page } from '@playwright/test';

const map = (page: Page) => page.locator('.campus-frame');
const tools = (page: Page) => page.locator('.campus-dock');
const glass = (page: Page) => page.locator('.glass-window:visible');
const mode = (page: Page) =>
  page.locator('.campus-mode-switch, .overview-mode-switch');

async function openMap(page: Page) {
  await page.goto('/');
  await expect(page.locator('.hud-toggle')).toBeVisible({ timeout: 45000 });
}

test('homepage modes release the iframe, preserve drafts and restore the map without changing a saved preference through temporary links', async ({
  page,
}, info) => {
  const frameRequests: string[] = [];
  page.on('request', (request) => {
    if (
      new URL(request.url()).pathname === '/gis/' &&
      request.isNavigationRequest()
    )
      frameRequests.push(request.url());
  });
  await openMap(page);
  expect(frameRequests).toHaveLength(1);
  await page.evaluate(() => {
    window.addEventListener('message', (event) => {
      if (
        event.origin === location.origin &&
        event.data?.type === 'VIEW_CHANGED'
      ) {
        document.documentElement.dataset.testOrbit = event.data.orbit;
      }
    });
  });
  const viewer = page.frameLocator('.campus-frame').locator('model-viewer');
  await viewer.evaluate((element) => {
    element.setAttribute('camera-orbit', '45deg 65deg 24m');
    (
      element as HTMLElement & { jumpCameraToGoal: () => void }
    ).jumpCameraToGoal();
  });
  await expect(page.locator('html')).toHaveAttribute(
    'data-test-orbit',
    /^0\.78/,
  );
  const study = tools(page).getByRole('link', { name: 'Học tập', exact: true });
  await study.click();
  await glass(page)
    .getByRole('button', {
      name: 'Thêm hoạt động',
      exact: true,
      expanded: false,
    })
    .click();
  const title = glass(page).getByRole('textbox', {
    name: 'Tên hoạt động',
    exact: true,
  });
  await title.fill('Bản nháp đổi chế độ');
  await mode(page).click();
  const guard = page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' });
  await expect(guard).toBeVisible();
  await guard.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }).click();
  await expect(title).toHaveValue('Bản nháp đổi chế độ');
  await mode(page).click();
  await guard.getByRole('button', { name: 'Đóng và tiếp tục' }).click();
  await expect(page.locator('.app-shell')).toBeVisible();
  await expect(map(page)).toHaveCount(0);
  await expect(tools(page)).toHaveCount(0);
  await expect(glass(page)).toHaveCount(0);
  expect(frameRequests).toHaveLength(1);
  await mode(page).click();
  await expect(map(page)).toHaveCount(1);
  await expect(page.locator('.campus-loading')).toHaveCount(0, {
    timeout: 45000,
  });
  expect(frameRequests).toHaveLength(2);
  await expect(viewer).toHaveAttribute('camera-orbit', /^0\.78/);
  await expect(glass(page)).toHaveCount(0);
  await mode(page).click();
  await expect(page.locator('.app-shell')).toBeVisible();
  await page.reload();
  await expect(page.locator('.app-shell .overview-hero')).toBeVisible();
  await expect(map(page)).toHaveCount(0);
  expect(frameRequests).toHaveLength(2);
  const search = page.getByRole('searchbox', {
    name: 'Tìm công cụ hoặc phòng học',
  });
  await search.fill('lich cua toi');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(glass(page)).toHaveCount(0);
  await page.goBack();
  await expect(search).toBeVisible();
  await search.fill('B4.10');
  await page.getByRole('button', { name: 'Tìm B4.10 trên bản đồ' }).click();
  await expect(
    page.frameLocator('.campus-frame').locator('.gis-room-dialog'),
  ).toBeVisible({ timeout: 45000 });
  await page.goto('/campus-map?room=B4.10');
  await expect(
    page.frameLocator('.campus-frame').locator('.gis-room-dialog'),
  ).toBeVisible({ timeout: 45000 });
  await page.goto('/');
  await expect(page.locator('.app-shell')).toBeVisible();
  await expect(map(page)).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('overview-desktop.png') });
});

test('toolbar labels, author configuration and reduced motion are accessible on desktop and mobile', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await openMap(page);
  const frame = page.frameLocator('.campus-frame');
  const tour = frame.getByRole('button', { name: 'Xem 360°' });
  const theme = frame.locator('#toggle-screen-mode-button');
  await expect(tour.getByText('Xem 360°')).toBeVisible();
  await expect(theme).toContainText('Sáng');
  if ((await theme.getAttribute('aria-label')) === 'Chuyển sang chế độ Sáng') {
    await theme.click();
    await expect(theme).toHaveAttribute('aria-label', 'Chuyển sang chế độ Tối');
  }
  await theme.click();
  await expect(theme).toContainText('Tối');
  await expect(frame.locator('.gis-weather')).toBeVisible();
  expect(
    await frame
      .locator('.gis-weather')
      .evaluate((el) => el.getBoundingClientRect().width),
  ).toBeLessThanOrEqual(202);
  const menu = page.getByRole('button', {
    name: 'Mở điều hướng MyUIT',
    exact: true,
  });
  await menu.click();
  const entry = page.getByRole('button', { name: 'Giới thiệu tác giả' });
  await entry.press('Enter');
  const authors = page.getByRole('dialog', {
    name: 'Giới thiệu tác giả',
    exact: true,
  });
  const close = authors.getByRole('button', {
    name: 'Đóng giới thiệu tác giả',
  });
  await expect(close).toBeFocused();
  await expect(
    page.locator(
      '.campus-drawer-overlay, .navigation-overlay, .author-overlay',
    ),
  ).toHaveCount(1);
  await expect(page.locator('.campus-drawer')).toHaveCount(0);
  await expect(authors.locator('.author-card')).toHaveCount(2);
  await expect(authors.getByText('UI/UX · Web Developer')).toBeVisible();
  await expect(authors.getByText('Designer · Web Developer')).toBeVisible();
  for (const name of ['DucLoc0802', 'helitoo']) {
    const github = authors.getByRole('link', { name: 'Mở GitHub của ' + name });
    await expect(github).toHaveAttribute('href', 'https://github.com/' + name);
    await expect(github).toHaveAttribute('target', '_blank');
    await expect(github).toHaveAttribute('rel', 'noopener noreferrer');
  }
  const href = await authors
    .getByRole('link', { name: 'Liên hệ qua email' })
    .getAttribute('href');
  expect(decodeURIComponent(href!)).toBe(
    'mailto:ducloc0802.dev@gmail.com?subject=Góp ý về MyUIT',
  );
  await expect(authors.locator('a[href^="mailto:"]')).toHaveCount(1);
  expect(await authors.evaluate((node) => node.getAnimations().length)).toBe(0);
  const dimensions = await authors.boundingBox();
  expect(dimensions!.width).toBe(600);
  expect(dimensions!.height).toBeLessThan(300);
  await page.screenshot({ path: info.outputPath('authors-map.png') });
  await page.setViewportSize({ width: 320, height: 750 });
  await expect(authors.locator('.author-card').nth(1)).toBeVisible();
  await page.screenshot({ path: info.outputPath('authors-mobile.png') });
  await page.keyboard.press('Escape');
  await expect(authors).toHaveCount(0);
  await expect(menu).toBeFocused();
  await expect(map(page)).toHaveCount(1);
  await mode(page).click();
  await expect(page.locator('.app-shell')).toBeVisible();
  const toggle = page.getByRole('button', {
    name: 'Mở điều hướng',
    exact: true,
  });
  await toggle.click();
  await entry.click();
  await expect(authors).toBeVisible();
  await expect(page.locator('.mobile-drawer')).toHaveCount(0);
  await expect(
    page.locator('.navigation-overlay, .author-overlay'),
  ).toHaveCount(1);
  await close.click();
  await expect(toggle).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 900 });
  await entry.click();
  await expect(page.locator('.desktop-sidebar')).toBeVisible();
  await expect(
    page.locator('.navigation-overlay, .author-overlay'),
  ).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(entry).toBeFocused();
  await entry.click();
  await page.setViewportSize({ width: 320, height: 750 });
  await page.keyboard.press('Escape');
  await expect(mode(page)).toBeFocused();
});

test('motion runs on workspace transitions, supports rapid reopening and leaves the renderer intact', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openMap(page);
  const iframe = await map(page).elementHandle();
  await page.evaluate(() => {
    const original = Element.prototype.animate;
    const durations: number[] = [];
    Element.prototype.animate = function (frames, options) {
      const animation = original.call(this, frames, options);
      if (this.matches('.glass-window')) {
        durations.push(Number(animation.effect?.getComputedTiming().duration));
        document.documentElement.dataset.testMotion = durations.join(',');
      }
      return animation;
    };
  });
  const menu = page.locator('.campus-menu-button');
  await menu.click();
  const drawer = page.locator('.campus-drawer');
  await expect(drawer).toHaveCSS('animation-name', 'myuit-drawer-in');
  await drawer.getByRole('button', { name: 'Đóng điều hướng MyUIT' }).click();
  await expect(drawer).toHaveCount(0);
  await expect(menu).toBeFocused();
  const study = tools(page).getByRole('link', { name: 'Học tập', exact: true });
  await study.click();
  const observed = page.locator('html');
  await expect(observed).toHaveAttribute('data-test-motion', '280');
  await glass(page).getByRole('tab', { name: 'Ghi chú', exact: true }).click();
  await expect(observed).toHaveAttribute('data-test-motion', '280');
  await glass(page).getByRole('button', { name: 'Mở rộng cửa sổ' }).click();
  await expect(observed).toHaveAttribute('data-test-motion', '280,220');
  await glass(page)
    .getByRole('button', { name: 'Khôi phục kích thước' })
    .click();
  await expect(observed).toHaveAttribute('data-test-motion', '280,220,220');
  await glass(page).getByRole('button', { name: 'Thu nhỏ cửa sổ' }).click();
  await expect(glass(page)).toHaveCount(0);
  await study.click();
  await expect(
    glass(page).getByRole('tab', { name: 'Ghi chú', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(observed).toHaveAttribute(
    'data-test-motion',
    '280,220,220,180,280',
  );
  await page.evaluate(() => {
    document
      .querySelector<HTMLButtonElement>(
        '.glass-window [data-window-action="close"]',
      )!
      .click();
    document
      .querySelector<HTMLAnchorElement>('.campus-dock a[href="/study"]')!
      .click();
  });
  await expect(observed).toHaveAttribute(
    'data-test-motion',
    '280,220,220,180,280,180',
  );
  await expect(glass(page)).toHaveCount(1);
  await expect(glass(page)).not.toHaveAttribute('data-exiting');
  await expect(
    glass(page).getByRole('tab', { name: 'Ghi chú', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  expect(await iframe?.evaluate((element) => element.isConnected)).toBe(true);
  await info.attach('motion-durations', {
    body: (await observed.getAttribute('data-test-motion'))!,
    contentType: 'text/plain',
  });
});
