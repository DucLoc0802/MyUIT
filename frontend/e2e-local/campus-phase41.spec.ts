import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'allow', hasTouch: true });

const widths = [320, 360, 375, 390, 412, 430, 768, 1024, 1440];
const day = '2026-11-24';

async function seed(page: Page) {
  const rows = [
    {
      id: 'mobile-morning',
      title: 'Hoạch định nguồn lực doanh nghiệp và quản trị vận hành tích hợp',
      start: '07:30',
      end: '10:45',
      location: 'B4.10',
      course: 'IS336',
    },
    {
      id: 'mobile-afternoon',
      title: 'Phân tích dữ liệu kinh doanh',
      start: '13:00',
      end: '16:15',
      location: 'B999.99',
      course: 'IS403',
    },
    {
      id: 'mobile-evening',
      title: 'Thực hành hệ thống thông tin',
      start: '18:05',
      end: '20:35',
      location: '',
      course: 'IS353',
    },
  ];
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await indexedDB.databases()).some(
          (item) => item.name === 'myuit_local_v1',
        ),
      ),
    )
    .toBe(true);
  await page.evaluate(
    ({ rows, date }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const transaction = db.transaction('events', 'readwrite');
          rows.forEach((row) =>
            transaction
              .objectStore('events')
              .put({ ...row, date, category: 'class', kind: 'teaching' }),
          );
          transaction.oncomplete = () => {
            db.close();
            resolve();
          };
          transaction.onabort = () => {
            db.close();
            reject(transaction.error);
          };
        };
      }),
    { rows, date: day },
  );
}

test('mobile Day groups actual times, makes mapped rooms actionable and keeps an explicit Week selection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/calendar');
  await expect(
    page.getByRole('button', { name: 'Ngày', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await seed(page);
  await page.goto('/calendar?date=' + day);
  const schedule = page.getByRole('region', { name: 'Lịch học theo ngày' });
  await expect(
    schedule.getByRole('heading', { name: 'Buổi sáng' }),
  ).toBeVisible();
  await expect(
    schedule.getByRole('heading', { name: 'Buổi chiều' }),
  ).toBeVisible();
  await expect(
    schedule.getByRole('heading', { name: 'Buổi tối' }),
  ).toBeVisible();
  await expect(schedule).toContainText('10:45');
  await expect(schedule).toContainText('20:35');
  await expect(schedule).toContainText('Chưa có thông tin phòng');
  await expect(schedule.getByRole('link', { name: /B999\.99/ })).toHaveCount(0);
  await expect(
    schedule.getByRole('link', { name: 'Xem phòng B4.10 trên bản đồ' }),
  ).toHaveAttribute('href', '/campus-map?room=B4.10');
  const firstCourse = schedule.getByRole('button', {
    name: /Hoạch định nguồn lực doanh nghiệp/,
  });
  const firstEntry = schedule.locator('.mobile-day-entry').first();
  const accent = await firstEntry.getAttribute('data-accent');
  expect(accent).toMatch(/^[0-4]$/);
  await firstCourse.tap();
  const details = page.getByRole('dialog', { name: 'Chi tiết sự kiện' });
  await expect(details).toContainText('07:30 – 10:45');
  await page.keyboard.press('Escape');
  await expect(details).toBeHidden();
  await page.getByRole('button', { name: 'Khoảng thời gian sau' }).tap();
  await expect(schedule).toContainText('Chưa có buổi học trong ngày này.');
  await page.getByRole('button', { name: 'Khoảng thời gian trước' }).tap();
  await expect(firstEntry).toHaveAttribute('data-accent', accent!);
  const month = page.getByRole('button', { name: 'Tháng', exact: true });
  await month.tap();
  await expect(month).toHaveAttribute('aria-pressed', 'true');
  const week = page.getByRole('button', { name: 'Tuần', exact: true });
  await week.click();
  await expect(page.locator('.personal-period-table')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(week).toHaveAttribute('aria-pressed', 'true');
  await page.setViewportSize({ width: 320, height: 600 });
  await expect(week).toHaveAttribute('aria-pressed', 'true');
  const scroller = page.locator('.personal-timetable .semester-scroll');
  await expect
    .poll(() =>
      scroller.evaluate((element) => element.scrollWidth > element.clientWidth),
    )
    .toBe(true);
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 320);
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  await schedule
    .getByRole('link', { name: 'Xem phòng B4.10 trên bản đồ' })
    .click();
  await expect(page).toHaveURL(/\/campus-map\?room=B4.10/);
  await expect(
    page
      .frameLocator('.campus-frame')
      .getByText('B4.10', { exact: true })
      .first(),
  ).toBeVisible({ timeout: 45000 });
});

test.describe('offline mobile', () => {
  test('Day keeps room identifiers readable offline without GIS requests', async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 375, height: 750 });
    await page.goto('/settings');
    await expect(page.getByText(/Sẵn sàng sử dụng ngoại tuyến/)).toBeVisible({
      timeout: 60000,
    });
    await seed(page);
    await context.setOffline(true);
    const requests: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/gis/'))
        requests.push(request.url());
    });
    await page.goto('/calendar?date=' + day);
    const schedule = page.getByRole('region', { name: 'Lịch học theo ngày' });
    await expect(schedule).toContainText('B4.10');
    await expect(
      schedule.getByRole('link', { name: /trên bản đồ/ }),
    ).toHaveCount(0);
    await expect(schedule).toContainText('Bản đồ cần mạng');
    expect(requests).toEqual([]);
  });
});

test('mobile utilities expand, close by Escape and reopen Student Services without a second iframe', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.hud-toggle')).toBeVisible({ timeout: 45000 });
  const frame = page.frameLocator('.campus-frame');
  const toggle = frame.getByRole('button', {
    name: 'Tiện ích campus',
    exact: true,
  });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(
    frame.getByRole('button', { name: 'Dịch vụ sinh viên' }),
  ).toHaveCount(0);
  await toggle.click();
  const labels = [
    'Hướng dẫn',
    'Về iMap',
    'Về UIT',
    'Lịch phòng',
    'Tuyến xe',
    'Dịch vụ sinh viên',
  ];
  for (const label of labels) {
    const control = frame.getByRole('button', { name: label, exact: true });
    await expect(control).toBeVisible();
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await frame.getByRole('button', { name: 'Hướng dẫn', exact: true }).tap();
  await expect(frame.locator('.driver-popover')).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await frame.locator('.driver-popover-close-btn').tap();
  await expect(frame.locator('.driver-popover')).toBeHidden();
  await toggle.focus();
  await toggle.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(toggle).toBeVisible();
  await toggle.tap();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await frame.locator('model-viewer').tap({ position: { x: 390, y: 120 } });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ width: 390, height: 844 });
  await toggle.click();
  await frame.getByRole('button', { name: 'Dịch vụ sinh viên' }).click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.glass-window:visible')).toHaveAttribute(
    'data-module',
    'services',
  );
  await expect(page.locator('.campus-frame')).toHaveCount(1);
});

test('the Notebook remains editable and scrollable in a short mobile viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 420 });
  await page.goto('/study?tab=notebook');
  await page.getByRole('button', { name: 'Ghi chú mới' }).tap();
  const title = page.getByRole('textbox', { name: 'Tiêu đề' });
  await expect(title).toBeFocused();
  await title.fill('Ghi chú kiểm thử giao diện');
  await page.getByRole('textbox', { name: 'Nội dung' }).fill('Nội dung lưu cục bộ.');
  const save = page.getByRole('button', { name: 'Xong', exact: true });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
  await save.tap();
  await expect(
    page.getByRole('heading', { name: 'Ghi chú kiểm thử giao diện', exact: true }),
  ).toBeVisible();
});

test('academic routes keep horizontal overflow inside intended regions', async ({
  page,
}) => {
  const routes = [
    '/dashboard',
    '/calendar',
    '/registration-plans',
    '/academic',
    '/courses',
    '/study',
    '/study?tab=notebook',
    '/goals',
    '/study-resources',
    '/settings',
  ];
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator('.app-shell #main')).toBeVisible();
      for (const width of widths) {
        await page.setViewportSize({ width, height: width > 767 ? 850 : 700 });
        const geometry = await page.evaluate(
          () =>
            new Promise<number[]>((resolve) => {
              requestAnimationFrame(() =>
                requestAnimationFrame(() =>
                  resolve([
                    document.documentElement.clientWidth,
                    document.documentElement.scrollWidth,
                  ]),
                ),
              );
            }),
        );
        expect(
          geometry[1],
          `${route} · ${theme} · ${width}px`,
        ).toBeLessThanOrEqual(geometry[0]!);
      }
    }
  }
});
