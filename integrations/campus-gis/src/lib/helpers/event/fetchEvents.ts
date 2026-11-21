import type { Event } from '@/lib/types/event';
import { parseTabTable } from '@/lib/helpers/event/parseTabTable';
import { httpClient } from '@/lib/httpClient';

import { SCHEDULE_URL } from '@/lib/apiConfig';
export async function fetchEvents(): Promise<Event[]> {
  if (!SCHEDULE_URL)
    throw new Error(
      'Lịch phòng trực tuyến chưa được cấu hình. Đây không phải lịch cá nhân MyUIT.',
    );
  const response = await fetch(SCHEDULE_URL, {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw new Error(
      'Chưa tải được lịch phòng trực tuyến. Hãy thử lại khi có mạng.',
    );
  const html = await response.text();

  const doc = new DOMParser().parseFromString(html, 'text/html');

  const events: Event[] = [];

  // Each building tab has id like "tab_A", "tab_B", "tab_C", …
  doc.querySelectorAll<HTMLElement>('[id^="tab_"]').forEach((tab) => {
    const tabId = tab.getAttribute('id') ?? '';
    const buildingId = tabId.replace('tab_', '');
    const table = tab.querySelector('table');
    if (table) events.push(...parseTabTable(table, buildingId));
  });

  return events;
}
