import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
const gis = (page: Page) => page.frameLocator('.campus-frame');
async function put(
  page: Page,
  store: string,
  records: Record<string, unknown>[],
) {
  await page.evaluate(
    async ({ store, records }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open('myuit_local_v1');
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        for (const record of records) tx.objectStore(store).put(record);
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      db.close();
      const channel = new BroadcastChannel('myuit_local_sync');
      channel.postMessage({ store });
      channel.close();
    },
    { store, records },
  );
}
async function openMap(page: Page, path = '/') {
  await page.goto(path);
  await expect(page.locator('.campus-frame')).toBeVisible();
  await expect(page.locator('.campus-loading')).toHaveCount(0, {
    timeout: 45000,
  });
  if (new URL(page.url()).searchParams.has('room')) {
    await expect(gis(page).locator('.gis-room-dialog')).toBeVisible({
      timeout: 45000,
    });
    await expect(page.locator('.campus-hud')).toHaveCount(0);
  } else {
    await expect(page.locator('.hud-toggle')).toBeVisible({ timeout: 45000 });
  }
}
async function launch(page: Page, label: string) {
  await page
    .getByRole('button', { name: 'Mở điều hướng MyUIT', exact: true })
    .click();
  await page
    .getByRole('navigation', { name: 'Điều hướng MyUIT', exact: true })
    .getByRole('link', { name: label, exact: true })
    .click();
}
const win = (page: Page) => page.locator('.glass-window:visible');
const studyDock = (page: Page) =>
  page
    .locator('.campus-dock')
    .getByRole('link', { name: 'Học tập', exact: true });
async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('myuit_local_v1');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const names = Array.from(db.objectStoreNames);
    const output: Record<string, unknown> = {};
    for (const name of names)
      output[name] = await new Promise((resolve, reject) => {
        const r = db.transaction(name).objectStore(name).getAll();
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    db.close();
    return output;
  });
}

test('study workspace keeps four tabs and one GIS renderer across its lifecycle', async ({
  page,
}) => {
  let models = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/map.glb')) models++;
  });
  await openMap(page);
  const frame = await (
    await page.locator('.campus-frame').elementHandle()
  ).contentFrame();
  const camera = () =>
    gis(page)
      .locator('model-viewer')
      .evaluate((node) => {
        const model = node as HTMLElement & {
          getCameraOrbit: () => unknown;
          getCameraTarget: () => unknown;
        };
        return [model.getCameraOrbit(), model.getCameraTarget()];
      });
  const initialCamera = await camera();
  const before = await snapshot(page);
  await studyDock(page).click();
  const study = win(page);
  await expect(study).toHaveAttribute('data-module', 'study');
  await expect(
    study.getByRole('heading', { name: 'Không gian học tập', exact: true }),
  ).toBeVisible();
  const tabs = study.getByRole('tab');
  await expect(tabs).toHaveText([
    'Công việc',
    'Mục tiêu',
    'Ghi chú',
    'Tài liệu',
  ]);
  const tasks = tabs.first();
  const goals = tabs.nth(1);
  const resources = tabs.last();
  await expect(tasks).toHaveAttribute('aria-selected', 'true');
  await tasks.press('ArrowRight');
  await expect(goals).toBeFocused();
  await expect(
    study
      .getByRole('tabpanel')
      .getByRole('heading', { name: 'Mục tiêu học tập' }),
  ).toBeVisible();
  await goals.focus();
  await goals.press('End');
  await expect(resources).toBeFocused();
  await expect(resources).toHaveAttribute('aria-selected', 'true');
  const resource = study.getByRole('link', { name: 'SVUIT', exact: true });
  await expect(resource).toHaveAttribute('href', 'https://svuit.org/');
  await expect(resource).toHaveAttribute('target', '_blank');
  await study.getByRole('button', { name: 'Mở rộng cửa sổ' }).click();
  await expect(resources).toHaveAttribute('aria-selected', 'true');
  await study.getByRole('button', { name: 'Khôi phục kích thước' }).click();
  await study.getByRole('button', { name: 'Thu nhỏ cửa sổ' }).click();
  await expect(study).toHaveCount(0);
  await studyDock(page).click();
  await expect(resources).toHaveAttribute('aria-selected', 'true');
  await goals.click();
  await expect(
    study.getByRole('textbox', { name: 'Tìm mục tiêu' }),
  ).toBeVisible();
  await resources.click();
  await study.getByRole('button', { name: 'Đóng cửa sổ' }).click();
  await expect(studyDock(page)).toBeFocused();
  await studyDock(page).click();
  await expect(tasks).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.campus-frame')).toHaveCount(1);
  expect(frame?.isDetached()).toBe(false);
  expect(await camera()).toEqual(initialCamera);
  expect(models).toBe(1);
  expect(await snapshot(page)).toEqual(before);
  await launch(page, 'Đăng ký học phần');
  await expect(win(page)).toHaveAttribute('data-module', 'registration');
  await launch(page, 'Kế hoạch học tập');
  await expect(win(page)).toHaveAttribute('data-module', 'academic');
});

test('daily study creates, tracks, completes and projects task deadlines', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-11-23T05:00:00Z'));
  await openMap(page);
  await studyDock(page).click();
  const study = win(page);
  await study
    .getByRole('button', {
      name: 'Thêm hoạt động',
      exact: true,
      expanded: false,
    })
    .click();
  const title = study.getByRole('textbox', {
    name: 'Tên hoạt động',
    exact: true,
  });
  const add = study.getByRole('button', {
    name: 'Thêm hoạt động',
    exact: true,
  });
  const due = study.getByLabel(/Hạn hoàn thành/);
  await add.click();
  await expect(study.getByRole('alert')).toContainText(
    'Hãy nhập tên hoạt động',
  );
  await study
    .getByRole('button', { name: 'Nộp báo cáo môn...', exact: true })
    .click();
  await expect(title).toBeFocused();
  await expect(title).toHaveValue('Nộp báo cáo môn ');
  expect(
    await title.evaluate((input: HTMLInputElement) => input.selectionStart),
  ).toBe('Nộp báo cáo môn '.length);
  await page.keyboard.insertText('OLAP');
  await study
    .getByRole('button', { name: 'Thu gọn form tạo hoạt động' })
    .click();
  await expect(title).toBeHidden();
  await study
    .getByRole('button', {
      name: 'Thêm hoạt động',
      exact: true,
      expanded: false,
    })
    .click();
  await expect(title).toHaveValue('Nộp báo cáo môn OLAP');
  await study.getByRole('radio', { name: 'Deadline' }).check();
  await add.click();
  await expect(study.getByRole('alert')).toContainText('cần có hạn');
  await due.fill('31/11/26');
  await add.click();
  await expect(study.getByRole('alert')).toContainText('dd/mm/yy');
  await due.fill('23/11/26');
  await add.click();
  const report = study.getByRole('button', { name: /Nộp báo cáo môn OLAP/ });
  await expect(report).toBeVisible();
  await report.click();
  const task = study.locator('.study-task').filter({
    has: page.getByRole('button', { name: /Nộp báo cáo môn OLAP/ }),
  });
  await expect(task.getByRole('progressbar')).toHaveAttribute('value', '0');
  for (const value of [25, 50, 75]) {
    await task.getByRole('button', { name: `${value}%`, exact: true }).click();
    await expect(task.getByRole('progressbar')).toHaveAttribute(
      'value',
      String(value),
    );
  }
  await task.getByRole('button', { name: 'Khác', exact: true }).click();
  const progress = task.getByLabel('Tiến độ (%)');
  await progress.fill('100');
  await task.getByRole('button', { name: 'Lưu tiến độ' }).click();
  await expect(task.getByRole('alert')).toContainText('0 đến 99');
  await progress.fill('99');
  await task.getByRole('button', { name: 'Lưu tiến độ' }).click();
  await expect(task.getByRole('progressbar')).toHaveAttribute('value', '99');
  await task.getByRole('button', { name: 'Hoàn thành', exact: true }).click();
  await expect(
    study.getByRole('button', { name: 'Đã hoàn thành', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(task.getByRole('progressbar')).toHaveAttribute('value', '100');
  await task.getByRole('button', { name: 'Đánh dấu chưa hoàn thành' }).click();
  await expect(task.getByRole('progressbar')).toHaveAttribute('value', '99');
  await task.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  const content = task.getByRole('textbox', { name: 'Ghi chú công việc' });
  await content.fill('Biểu đồ OLAP\nDòng hai');
  await study.getByRole('tab', { name: 'Ghi chú', exact: true }).click();
  await study.getByRole('button', { name: 'Thu nhỏ cửa sổ' }).click();
  await studyDock(page).click();
  await study.getByRole('tab', { name: 'Công việc', exact: true }).click();
  await expect(content).toHaveValue('Biểu đồ OLAP\nDòng hai');
  await study.getByRole('button', { name: 'Đóng cửa sổ' }).click();
  const guard = page
    .getByRole('alertdialog')
    .or(page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }));
  await expect(
    guard.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }),
  ).toBeVisible();
  await guard.getByRole('button', { name: 'Tiếp tục chỉnh sửa' }).click();
  await task.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(
    task.getByRole('button', { name: 'Lưu ghi chú' }),
  ).toBeDisabled();
  await study.getByRole('tab', { name: 'Ghi chú', exact: true }).click();
  await study.getByRole('button', { name: /Nộp báo cáo môn OLAP/ }).click();
  await expect(study.locator('.study-note-text')).toHaveText(
    'Biểu đồ OLAP\nDòng hai',
  );
  await study.getByRole('button', { name: 'Đi đến công việc' }).click();
  await expect(content).toHaveValue('Biểu đồ OLAP\nDòng hai');
  await study.getByRole('button', { name: 'Thu nhỏ cửa sổ' }).click();
  await expect(page.locator('.hud-count-deadline')).toHaveAttribute(
    'aria-label',
    'Đến hạn hôm nay: 1',
  );
  await studyDock(page).click();
  await page.reload();
  await expect(report).toBeVisible();
  await report.click();
  await expect(task.getByRole('progressbar')).toHaveAttribute('value', '99');
  await task.getByRole('button', { name: 'Ghi chú', exact: true }).click();
  await expect(content).toHaveValue('Biểu đồ OLAP\nDòng hai');
  await task.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  await task.getByLabel(/Hạn hoàn thành/).fill('24/11/26');
  await task.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await study.getByRole('button', { name: 'Đóng cửa sổ' }).click();
  await expect(page.locator('.hud-count-deadline')).toHaveAttribute(
    'aria-label',
    'Đến hạn hôm nay: 0',
  );
  const hud = page.locator('.campus-hud');
  const hudTask = hud.getByRole('button', { name: /Nộp báo cáo môn OLAP/ });
  if ((await hud.getAttribute('data-collapsed')) === 'true')
    await hud.locator('.hud-toggle').click();
  await expect(hudTask).toBeVisible();
  await hudTask.click();
  await expect(task.getByRole('progressbar')).toHaveAttribute('value', '99');
  await task.getByRole('button', { name: 'Hoàn thành', exact: true }).click();
  await expect(task.getByRole('progressbar')).toHaveAttribute('value', '100');
  await study.getByRole('button', { name: 'Đóng cửa sổ' }).click();
  await expect(hud.locator('.hud-toggle')).toBeVisible();
  await expect(hudTask).toHaveCount(0);
  await page.goto('/calendar?view=activity&date=2026-11-24');
  const indicator = page.getByRole('region', { name: 'Hạn từ Công việc' });
  await expect(indicator).toContainText('Đã hoàn thành');
  await indicator.getByRole('link', { name: /Nộp báo cáo môn OLAP/ }).click();
  const standalone = page.locator('.study-workspace:visible');
  await standalone
    .getByRole('button', { name: 'Xóa công việc', exact: true })
    .click();
  await expect(
    standalone.getByText('Xóa công việc này sẽ xóa cả ghi chú đi kèm.'),
  ).toBeVisible();
  await standalone.getByRole('button', { name: 'Xác nhận xóa' }).click();
  await expect(
    standalone.getByRole('button', { name: /Nộp báo cáo môn OLAP/ }),
  ).toHaveCount(0);
  await page.goto('/calendar?view=activity&date=2026-11-24');
  await expect(indicator).toHaveCount(0);
  const stored = await snapshot(page);
  expect(stored.study_tasks).toEqual([]);
  expect(stored.study_notes).toEqual([]);
  expect(stored.events).toEqual([]);
});

test('study notebook keeps source dates and exports the selected period as UTF-8', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 920 });
  await page.clock.setFixedTime(new Date('2026-11-23T05:00:00Z'));
  await openMap(page);
  await put(page, 'goals', [
    {
      id: 'study-journal-fixture',
      title: 'Đọc tiếng Anh',
      description: '',
      reminder: false,
      color: 'blue',
      startDate: '2026-11-20',
      endDate: '2026-11-30',
      status: 'active',
      updatedAt: '2026-11-23T05:00:00Z',
      entries: [
        {
          date: '2026-11-23',
          checkedIn: true,
          note: 'Câu ví dụ',
          rating: null,
        },
        { date: '2026-11-22', checkedIn: true, note: '', rating: null },
      ],
    },
  ]);
  await studyDock(page).click();
  const study = win(page);
  await study.getByRole('button', { name: 'Mở rộng cửa sổ' }).click();
  await study.getByRole('tab', { name: 'Ghi chú', exact: true }).click();
  await expect(study.getByText('Hôm nay · 23/11/2026')).toBeVisible();
  const create = study.getByRole('button', {
    name: 'Ghi chú mới',
    exact: true,
  });
  await create.click();
  await study
    .getByRole('textbox', { name: 'Tiêu đề', exact: true })
    .fill('Bản nháp');
  await study.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(
    study.getByRole('button', { name: /^Bản nháp.*Cá nhân$/ }),
  ).toHaveCount(0);
  await create.click();
  await study
    .getByRole('textbox', { name: 'Tiêu đề', exact: true })
    .fill('Hàm đệ quy');
  await study
    .getByRole('textbox', { name: 'Nội dung', exact: true })
    .fill('Đệ quy tiếng Việt\n- Một ví dụ');
  await study.getByRole('button', { name: 'Xong', exact: true }).click();
  await expect(
    study.getByRole('heading', { name: 'Hàm đệ quy', exact: true }),
  ).toBeVisible();
  await expect(
    study.getByRole('button', { name: /Đọc tiếng Anh.*Mục tiêu/ }),
  ).toBeVisible();
  const download = async (label: string, extension: string) => {
    const scope = (await study.locator('.study-note-text').isVisible())
      ? 'Xuất ghi chú này'
      : 'Xuất ghi chú trong khoảng đang xem';
    await study.getByRole('button', { name: scope, exact: true }).click();
    const started = page.waitForEvent('download');
    await study.getByRole('button', { name: label, exact: true }).click();
    const file = await started;
    expect(file.suggestedFilename()).toMatch(new RegExp(`\\.${extension}$`));
    return readFile((await file.path())!, 'utf8');
  };
  const txt = await download('Tải TXT', 'txt');
  expect(txt.charCodeAt(0)).toBe(0xfeff);
  expect(txt).toContain('Đệ quy tiếng Việt\n- Một ví dụ');
  expect(txt).not.toContain('Câu ví dụ');
  const md = await download('Tải Markdown', 'md');
  expect(md).toContain('## Hàm đệ quy');
  await study.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  await study
    .getByRole('textbox', { name: 'Nội dung', exact: true })
    .fill('Sửa rồi hủy');
  await study.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(study.locator('.study-note-text')).toHaveText(
    'Đệ quy tiếng Việt\n- Một ví dụ',
  );
  await study.getByRole('button', { name: 'Danh sách ghi chú' }).click();
  await expect(await download('Tải TXT', 'txt')).toContain('Câu ví dụ');
  await study.getByRole('button', { name: 'Khoảng thời gian trước' }).click();
  await expect(
    study.getByText('Chưa có ghi chú trong khoảng thời gian này.'),
  ).toBeVisible();
  await study.getByRole('button', { name: 'Khoảng thời gian sau' }).click();
  await study.getByRole('button', { name: 'Tuần', exact: true }).click();
  await expect(
    study.getByRole('heading', { name: '23/11/2026', exact: true }),
  ).toBeVisible();
  expect(await download('Tải Markdown', 'md')).toContain(
    '23/11/2026 – 29/11/2026',
  );
  await study.getByRole('button', { name: 'Tháng', exact: true }).click();
  await expect(study.locator('details.study-note-date')).toHaveCount(1);
  await study.locator('summary').filter({ hasText: '23/11/2026' }).click();
  await study.getByRole('button', { name: /Đọc tiếng Anh.*Mục tiêu/ }).click();
  await study.getByRole('button', { name: 'Đi đến mục tiêu' }).click();
  await expect(
    study.getByRole('heading', { name: 'Đọc tiếng Anh', exact: true }).first(),
  ).toBeVisible();
  await study.getByRole('tab', { name: 'Ghi chú', exact: true }).click();
  await study.getByRole('button', { name: 'Danh sách ghi chú' }).click();
  await expect(
    study.getByRole('button', { name: 'Tháng', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(await download('Tải TXT', 'txt')).toContain('Tháng 11/2026');
  await page.reload();
  await page.setViewportSize({ width: 390, height: 844 });
  await study.getByRole('tab', { name: 'Ghi chú', exact: true }).click();
  await study.getByRole('button', { name: /Hàm đệ quy.*Cá nhân/ }).click();
  await expect(
    study.getByRole('heading', { name: 'Hàm đệ quy', exact: true }),
  ).toBeFocused();
  await expect(
    study.getByRole('button', { name: 'Ngày', exact: true }),
  ).toBeHidden();
  await study.getByRole('button', { name: 'Xóa ghi chú', exact: true }).click();
  await study.getByRole('button', { name: 'Xác nhận xóa' }).click();
  await expect(
    study.getByRole('button', { name: /Hàm đệ quy.*Cá nhân/ }),
  ).toHaveCount(0);
  expect((await snapshot(page)).study_notes).toEqual([]);
});

test('study goals retain a draft through history and save to the existing goals store', async ({
  page,
}) => {
  await openMap(page);
  await studyDock(page).click();
  const study = win(page);
  await study.getByRole('tab', { name: 'Mục tiêu', exact: true }).click();
  await study
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .first()
    .click();
  const draft = page.getByRole('dialog', { name: 'Một mục tiêu mới' });
  await draft.getByLabel(/Tên mục tiêu/).fill('Đọc tài liệu mỗi ngày');
  await page.goBack();
  await expect(study).toHaveCount(0);
  await studyDock(page).click();
  await expect(draft.getByLabel(/Tên mục tiêu/)).toHaveValue(
    'Đọc tài liệu mỗi ngày',
  );
  await draft
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .click();
  await expect(draft).toHaveCount(0);
  const title = study.getByRole('link', { name: 'Đọc tài liệu mỗi ngày' });
  await title.click();
  await expect(
    study
      .getByRole('heading', { name: 'Đọc tài liệu mỗi ngày', exact: true })
      .first(),
  ).toBeVisible();
  await expect(page).toHaveURL(/workspace=study/);
  await study.getByRole('link', { name: 'Tất cả mục tiêu' }).click();
  await study
    .getByRole('button', { name: 'Điểm danh hôm nay', exact: true })
    .click();
  await expect(
    study.getByRole('button', { name: 'Đã học hôm nay', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await study.getByRole('tab', { name: 'Tài liệu' }).click();
  await study.getByRole('tab', { name: 'Mục tiêu' }).click();
  const saved = (await snapshot(page)).goals as Array<{
    title: string;
    entries: Array<{ checkedIn: boolean }>;
  }>;
  expect(
    saved.some(
      (goal) =>
        goal.title === 'Đọc tài liệu mỗi ngày' &&
        goal.entries.some((entry) => entry.checkedIn),
    ),
  ).toBe(true);
  await page.goto('/goals');
  await expect(
    page.getByRole('link', { name: 'Đọc tài liệu mỗi ngày' }),
  ).toBeVisible();
  await page.goto('/study-resources');
  await expect(page.getByRole('link', { name: 'SVUIT' })).toBeVisible();
});

test('study tabs stay above a single content scroller at seven widths', async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await openMap(page);
  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(studyDock(page)).toBeInViewport();
    if (!(await win(page).count())) await studyDock(page).click();
    const study = win(page);
    for (const theme of ['light', 'dark']) {
      await page.evaluate((theme) => {
        document.documentElement.dataset.theme = theme;
      }, theme);
      for (const [index, tab] of [
        'Công việc',
        'Mục tiêu',
        'Ghi chú',
        'Tài liệu',
      ].entries()) {
        await study.getByRole('tab', { name: tab }).click();
        const panel = study.getByRole('tabpanel');
        await expect(panel).toBeVisible();
        const scroll = study.locator('.study-workspace-content');
        const tabRow = study.getByRole('tablist');
        const top = (await tabRow.boundingBox())?.y;
        expect(
          await scroll.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        ).toBe(true);
        const scrolled = await scroll.evaluate((el) => {
          el.scrollTop = el.scrollHeight;
          return el.scrollTop;
        });
        if (tab === 'Tài liệu') expect(scrolled).toBeGreaterThan(0);
        expect((await tabRow.boundingBox())?.y).toBe(top);
        if ([320, 1440].includes(width)) {
          await scroll.evaluate((el) => {
            el.scrollTop = 0;
          });
          await page.screenshot({
            path: info.outputPath(`${width}-${theme}-${index}.png`),
          });
        }
      }
    }
  }
  await page.setViewportSize({ width: 320, height: 550 });
  await win(page).getByRole('tab', { name: 'Mục tiêu', exact: true }).click();
  await win(page)
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .first()
    .click();
  const form = page.getByRole('dialog', { name: 'Một mục tiêu mới' });
  const title = form.getByLabel(/Tên mục tiêu/);
  await title.fill('Mục tiêu trên màn hình nhỏ');
  await expect(title).toBeInViewport();
  const bounds = await form.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
});

test('single tool closes clean modules and protects only unsaved drafts', async ({
  page,
}) => {
  await openMap(page);
  const before = await snapshot(page);
  await launch(page, 'Đăng ký học phần');
  await win(page)
    .getByLabel('Tên kế hoạch', { exact: true })
    .fill('Nháp cần giữ');
  await launch(page, 'Kế hoạch học tập');
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toContainText('thay đổi chưa lưu');
  await page
    .getByRole('button', { name: 'Tiếp tục chỉnh sửa', exact: true })
    .click();
  await expect(
    win(page).getByLabel('Tên kế hoạch', { exact: true }),
  ).toHaveValue('Nháp cần giữ');
  await launch(page, 'Kế hoạch học tập');
  await page
    .getByRole('button', { name: 'Đóng và tiếp tục', exact: true })
    .click();
  await win(page).getByLabel('ĐTBCTL mục tiêu', { exact: true }).fill('6.5');
  await page.goBack();
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Tiếp tục chỉnh sửa', exact: true })
    .click();
  await expect(
    win(page).getByLabel('ĐTBCTL mục tiêu', { exact: true }),
  ).toHaveValue('6.5');
  await page
    .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
    .click();
  await launch(page, 'Mục tiêu học tập');
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Tiếp tục chỉnh sửa', exact: true })
    .click();
  await launch(page, 'Kế hoạch học tập');
  await expect(
    win(page).getByLabel('ĐTBCTL mục tiêu', { exact: true }),
  ).toHaveValue('6.5');
  await win(page)
    .getByRole('button', { name: 'Lưu kế hoạch', exact: true })
    .click();
  await expect(
    win(page).getByRole('button', { name: 'Lưu kế hoạch', exact: true }),
  ).toBeDisabled();
  await launch(page, 'Lịch của tôi');
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toHaveCount(0);
  await expect(page.locator('.glass-window')).toHaveCount(1);
  for (const label of [
    'Tra cứu môn học',
    'Mục tiêu học tập',
    'Cài đặt',
    'Tài liệu học tập',
    'Tổng quan',
  ]) {
    await launch(page, label);
    await expect(page.locator('.glass-window')).toHaveCount(1);
    await expect(
      page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
    ).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Đóng cửa sổ', exact: true }).click();
  await expect(page.locator('.glass-window')).toHaveCount(0);
  expect((await snapshot(page)).events).toEqual(before.events);
});

test('one controller, window operations, browser history, retained drafts and stable renderer', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let modelRequests = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/map.glb')) modelRequests++;
  });
  await openMap(page, '/campus-map?room=B4.10');
  await expect(gis(page).locator('.gis-room-dialog')).toBeVisible();
  const original = page.frames().find((f) => f.url().includes('/gis/'))!;
  await original.evaluate(async () => {
    const model = document.querySelector('model-viewer') as HTMLElement & {
      jumpCameraToGoal: () => void;
      getCameraOrbit: () => { theta: number; phi: number; radius: number };
    };
    model.setAttribute('camera-orbit', '-100deg 40deg 12m');
    await new Promise(requestAnimationFrame);
    model.jumpCameraToGoal();
  });
  await expect
    .poll(() =>
      original.evaluate(() => {
        const model = document.querySelector('model-viewer') as HTMLElement & {
          getCameraOrbit: () => { theta: number };
        };
        return model.getCameraOrbit().theta;
      }),
    )
    .toBeCloseTo((-100 * Math.PI) / 180, 6);
  const camera = await original.evaluate(() => {
    const model = document.querySelector('model-viewer') as HTMLElement & {
      getCameraOrbit: () => { theta: number; phi: number; radius: number };
    };
    const orbit = model.getCameraOrbit();
    return { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius };
  });
  const before = await snapshot(page);
  await launch(page, 'Lịch của tôi');
  await expect(win(page)).toHaveAttribute('data-module', 'calendar');
  await page
    .getByRole('button', { name: 'Mở rộng cửa sổ', exact: true })
    .click();
  await expect(win(page)).toHaveAttribute('data-expanded', 'true');
  await expect(
    win(page).getByRole('tab', { name: 'Thời khóa biểu', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Khôi phục kích thước', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
    .click();
  await expect(win(page)).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Mở điều hướng MyUIT', exact: true }),
  ).toBeFocused();
  await page
    .getByRole('navigation', { name: 'Truy cập nhanh MyUIT' })
    .getByRole('link', { name: 'Lịch học', exact: true })
    .click();
  await expect(win(page)).toHaveCount(1);
  await launch(page, 'Tra cứu môn học');
  await expect(win(page)).toHaveAttribute('data-module', 'courses');
  const search = win(page).getByRole('searchbox').first();
  await search.fill('IT001');
  await expect(search).toHaveValue('IT001');
  await launch(page, 'Mục tiêu học tập');
  await page.goBack();
  await expect(win(page)).toHaveAttribute('data-module', 'courses');
  await expect(win(page).getByRole('searchbox').first()).toHaveValue('');
  await expect(page).toHaveURL(/room=B4.10/);
  await page.goForward();
  await expect(win(page)).toHaveAttribute('data-module', 'goals');
  await page.getByRole('button', { name: 'Đóng cửa sổ', exact: true }).click();
  await expect(win(page)).toHaveCount(0);
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toHaveCount(0);
  expect(await snapshot(page)).toEqual(before);
  expect(page.frames().filter((f) => f.url().includes('/gis/'))).toHaveLength(
    1,
  );
  expect(original.isDetached()).toBe(false);
  const afterCamera = await original.evaluate(() => {
    const model = document.querySelector('model-viewer') as HTMLElement & {
      getCameraOrbit: () => { theta: number; phi: number; radius: number };
    };
    const orbit = model.getCameraOrbit();
    return { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius };
  });
  expect(afterCamera.theta).toBeCloseTo(camera.theta, 4);
  expect(afterCamera.phi).toBeCloseTo(camera.phi, 4);
  expect(afterCamera.radius).toBeCloseTo(camera.radius, 4);
  expect(modelRequests).toBe(1);
  expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath('retained-map.png') });
});

test('observed workspace performance samples retain one WebGL renderer and one model download', async ({
  page,
}, info) => {
  let models = 0;
  const errors: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/map.glb')) models++;
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMap(page);
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const samples: Record<string, unknown>[] = [];
  async function sample(state: string) {
    const before = await session.send('Performance.getMetrics');
    // A fixed observation interval measures deltas; it is not a readiness wait.
    await page.waitForTimeout(1200);
    const after = await session.send('Performance.getMetrics');
    const get = (values: typeof after, name: string) =>
      values.metrics.find((m) => m.name === name)?.value ?? 0;
    samples.push({
      state,
      observationMs: 1200,
      jsHeapBytes: get(after, 'JSHeapUsedSize'),
      taskSeconds: get(after, 'TaskDuration') - get(before, 'TaskDuration'),
      layouts: get(after, 'LayoutCount') - get(before, 'LayoutCount'),
      styleRecalculations:
        get(after, 'RecalcStyleCount') - get(before, 'RecalcStyleCount'),
      iframes: page.frames().filter((f) => /\/gis(?:\/|[?#]|$)/.test(f.url()))
        .length,
      modelDownloads: models,
    });
  }
  await sample('hud-visible');
  await page.locator('.hud-toggle').click();
  await sample('hud-collapsed');
  await launch(page, 'Lịch của tôi');
  await sample('compact-window');
  await page
    .getByRole('button', { name: 'Mở rộng cửa sổ', exact: true })
    .click();
  await sample('expanded-window');
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole('button', { name: 'Khôi phục kích thước', exact: true })
    .click();
  await sample('mobile-sheet');
  expect(models).toBe(1);
  expect(samples.every((sample) => sample.iframes === 1)).toBe(true);
  expect(errors).toEqual([]);
  await writeFile(
    info.outputPath('performance.json'),
    JSON.stringify(
      {
        environment:
          'Windows Chromium headless, software WebGL; no physical-device or GPU/FPS measurement',
        samples,
        errors,
      },
      null,
      2,
    ),
  );
});

test('calendar tab survives minimization and is reset when another tool replaces it', async ({
  page,
}) => {
  await openMap(page);
  await launch(page, 'Lịch của tôi');
  await page
    .getByRole('button', { name: 'Mở rộng cửa sổ', exact: true })
    .click();
  await win(page)
    .getByRole('tab', { name: 'Lịch hoạt động', exact: true })
    .click();
  await win(page)
    .getByRole('button', { name: /Thêm hoạt động/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const field = dialog.getByRole('textbox').first();
  await field.fill('Bản nháp cần giữ');
  // Escape is the module's own existing dismissal; workspace operations are nonmodal.
  await expect(field).toHaveValue('Bản nháp cần giữ');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
    .click();
  await launch(page, 'Mục tiêu học tập');
  await launch(page, 'Lịch của tôi');
  await page
    .getByRole('button', { name: 'Mở rộng cửa sổ', exact: true })
    .click();
  await expect(
    win(page).getByRole('tab', { name: 'Thời khóa biểu', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
});

test('real Portal ICS feeds HUD and location actions preserve exact stored source', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-11-16T01:00:00Z') });
  await page.goto('/calendar?date=2026-11-16');
  await page
    .getByRole('button', { name: 'Nhập lịch ICS', exact: true })
    .click();
  await page.getByLabel('Chọn tệp .ics', { exact: true }).setInputFiles({
    name: 'TKB_HK1_2026-2027.ics',
    mimeType: 'text/calendar',
    buffer: await readFile(
      new URL('../src/lib/fixtures/uit-portal-2026.ics', import.meta.url),
    ),
  });
  await expect(
    page.getByRole('dialog').getByRole('status').filter({ hasText: 'Đã lưu:' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  const stored = await snapshot(page);
  expect((stored.events as unknown[]).length).toBeGreaterThan(0);
  await openMap(page);
  await expect(page.locator('.campus-hud')).toContainText('Lịch hôm nay');
  await expect(
    page.locator('.campus-hud .next-class-status').first(),
  ).toHaveText('Lớp tiếp theo hôm nay');
  const rawBefore = (await snapshot(page)).events;
  const locate = page.getByRole('button', { name: /Định vị phòng/ }).first();
  await expect(locate).toBeVisible();
  await locate.click();
  await expect(page).toHaveURL(/room=/);
  expect((await snapshot(page)).events).toEqual(rawBefore);
});

test('verified aliases and unknown location preserve truthful GIS navigation', async ({
  page,
}) => {
  await openMap(page);
  for (const [code, path] of [
    ['B4.10', '/hotspot/B/138'],
    ['B3.02', '/hotspot/B/98'],
    ['B9.02', '/hotspot/B/105'],
    ['HTA', '/hotspot/A/16'],
    ['Sanbongro', '/hotspot/EA'],
  ] as const) {
    await page.evaluate((code) => {
      const url = new URL(location.href);
      url.searchParams.set('room', code);
      history.pushState(null, '', url.pathname + url.search);
    }, code);
    await expect
      .poll(() =>
        page
          .frames()
          .find((f) => f.url().includes('/gis/'))
          ?.url(),
      )
      .toContain(path);
  }
  await page.evaluate(() => {
    history.pushState(null, '', '/campus-map?room=UNKNOWN42');
  });
  await expect(page.locator('.campus-message')).toContainText('UNKNOWN42');
  await expect(page.locator('.campus-message')).toContainText('tìm kiếm');
  await expect(gis(page).locator('.gis-room-dialog')).toHaveCount(0);
});

test('live stored teaching, unfinished deadlines, goals and calendar location preserve module drafts', async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date('2026-11-16T01:00:00Z') });
  await openMap(page);
  const current = {
    id: 'campus-current',
    title: 'Lập trình tại campus',
    date: '2026-11-16',
    start: '07:30',
    end: '09:00',
    location: 'B4.10',
    category: 'class',
    kind: 'teaching',
    timezone: 'Asia/Ho_Chi_Minh',
    schemaVersion: 2,
  };
  const future = {
    ...current,
    id: 'campus-future',
    title: 'Buổi học tiếp theo',
    start: '10:00',
    end: '11:00',
    location: 'UNKNOWN42',
  };
  const deadline = {
    ...current,
    id: 'campus-due',
    title: 'Nộp bài campus',
    kind: 'deadline',
    category: 'personal',
    date: '2026-11-17',
    start: '23:59',
    end: '23:59',
  };
  const completed = {
    ...deadline,
    id: 'campus-completed',
    title: 'Bài đã hoàn thành',
    completedAt: '2026-11-15T01:00:00Z',
  };
  await put(page, 'events', [current, future, deadline, completed]);
  await put(page, 'goals', [
    {
      id: 'campus-goal',
      title: 'Ôn Java mỗi ngày',
      description: '',
      status: 'active',
      startDate: '2026-11-01',
      endDate: '2026-12-01',
      reminder: false,
      color: 'blue',
      entries: [
        {
          date: '2026-11-15',
          checkedIn: true,
          note: 'Ghi chú hôm qua',
          rating: null,
        },
        {
          date: '2026-11-16',
          checkedIn: false,
          note: 'Giữ ghi chú hôm nay',
          rating: 8,
        },
      ],
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
  ]);
  const hud = page.locator('.campus-hud');
  await expect(hud).toContainText('Lịch hôm nay · 2');
  await expect(hud.locator('.hud-row').first()).toContainText('Đang học');
  await expect(hud).toContainText('Sắp đến hạn · 1');
  await expect(hud).not.toContainText('Bài đã hoàn thành');
  await expect(hud).toContainText('Ôn Java mỗi ngày');
  await hud
    .getByRole('button', { name: 'Điểm danh hôm nay', exact: true })
    .click();
  await expect(
    hud.getByRole('button', { name: 'Đã điểm danh hôm nay', exact: true }),
  ).toBeDisabled();
  const toastBox = await page.locator('.toast').boundingBox(),
    dockBox = await page.locator('.campus-dock').boundingBox();
  expect(toastBox).not.toBeNull();
  expect(dockBox).not.toBeNull();
  expect(toastBox!.y + toastBox!.height).toBeLessThanOrEqual(dockBox!.y);
  const goal = (await snapshot(page)).goals as {
    status: string;
    entries: {
      date: string;
      checkedIn: boolean;
      note: string;
      rating: number;
    }[];
  }[];
  expect(goal[0]!.status).toBe('active');
  expect(goal[0]!.entries.find((e) => e.date === '2026-11-16')).toMatchObject({
    checkedIn: true,
    note: 'Giữ ghi chú hôm nay',
    rating: 8,
  });
  await put(page, 'events', [{ ...current, location: 'B3.02' }]);
  await expect(
    hud.getByRole('button', { name: 'Định vị phòng B3.02', exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: info.outputPath('populated-hud-desktop.png') });
  await hud.getByRole('button', { name: /Lập trình tại campus/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole('textbox').first();
  await input.fill('Bản nháp buổi học được giữ');
  await dialog
    .getByRole('link', { name: 'Xem phòng trên bản đồ', exact: true })
    .click();
  await expect(win(page)).toHaveCount(0);
  await expect
    .poll(() =>
      page
        .frames()
        .find((f) => f.url().includes('/gis/'))
        ?.url(),
    )
    .toContain('/hotspot/B/98');
  await page
    .getByRole('navigation', { name: 'Truy cập nhanh MyUIT' })
    .getByRole('link', { name: 'Lịch học', exact: true })
    .click();
  await expect(
    page.getByRole('dialog').getByRole('textbox').first(),
  ).toHaveValue('Bản nháp buổi học được giữ');
  expect(
    ((await snapshot(page)).events as { id: string; title: string }[]).find(
      (e) => e.id === 'campus-current',
    )?.title,
  ).toBe('Lập trình tại campus');
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
    .click();
  await put(page, 'events', [
    { ...deadline, completedAt: '2026-11-16T02:00:00Z' },
  ]);
  await page.evaluate(() => history.pushState(null, '', '/'));
  await page.setViewportSize({ width: 390, height: 844 });
  if (
    (await page.locator('.campus-hud').getAttribute('data-collapsed')) ===
    'true'
  )
    await page.locator('.hud-toggle').click();
  await expect(hud).toContainText('Sắp đến hạn · 0');
  await expect(hud).not.toContainText('Nộp bài campus');
  await page.screenshot({ path: info.outputPath('populated-hud-mobile.png') });
});

test('single tool settings fallback and standalone routes', async ({
  page,
}) => {
  await openMap(page);
  for (const label of [
    'Đăng ký học phần',
    'Kế hoạch học tập',
    'Cài đặt',
    'Tài liệu học tập',
  ]) {
    await launch(page, label);
    await expect(page.locator('.glass-window')).toHaveCount(1);
    await expect(
      page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
    ).toHaveCount(0);
  }
  await launch(page, 'Cài đặt');
  await win(page)
    .getByRole('checkbox', { name: /Giao diện cửa sổ thử nghiệm/ })
    .click();
  await expect(win(page)).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Truy cập nhanh MyUIT' })
    .getByRole('link', { name: 'Lịch học', exact: true })
    .click();
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.locator('.campus-frame')).toHaveCount(0);
});

test('responsive glass, HUD, focused workspaces and themes', async ({
  page,
}, info) => {
  await openMap(page);
  for (const width of [1440, 1280, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate((theme) => {
        localStorage.setItem('myuit:appearance', theme);
        document.documentElement.dataset.appearance = theme;
        document.documentElement.dataset.theme = theme;
        window.dispatchEvent(new Event('myuit:appearance-change'));
      }, theme);
      await page.screenshot({
        path: info.outputPath(`hud-${width}-${theme}.png`),
      });
      await launch(page, 'Lịch của tôi');
      if (width === 1440 && theme === 'light') {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect(win(page)).toHaveCSS('backdrop-filter', 'none');
        await page.emulateMedia({ reducedMotion: 'no-preference' });
      }
      const box = await win(page).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: info.outputPath(`calendar-${width}-${theme}.png`),
      });
      await page
        .getByRole('button', { name: 'Mở rộng cửa sổ', exact: true })
        .click();
      await expect(
        win(page).getByRole('tab', { name: 'Thời khóa biểu', exact: true }),
      ).toBeVisible();
      await page.screenshot({
        path: info.outputPath(`expanded-${width}-${theme}.png`),
      });
      await page
        .getByRole('button', { name: 'Khôi phục kích thước', exact: true })
        .click();
      await page
        .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
        .click();
    }
  }
});
