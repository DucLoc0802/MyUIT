import type { Page } from '@playwright/test';

// The current calendar keeps its date input inside the week/day picker popover.
export async function selectCalendarDate(page: Page, date: string) {
  const input = page.getByLabel('Ngày đang xem', { exact: true });
  if (!(await input.isVisible()))
    await page.getByRole('button', { name: /^Chọn (tuần|ngày)$/ }).click();
  await input.fill(date);
  await page.getByRole('button', { name: 'Xong', exact: true }).click();
}
