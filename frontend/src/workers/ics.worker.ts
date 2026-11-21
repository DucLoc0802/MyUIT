import { parseIcs } from '../domain/calendar/ics-calendar';
import type { PortalCatalogEntry } from '../domain/calendar/uit-portal-ics';
self.onmessage = (
  message: MessageEvent<{
    raw: string;
    sourceId: string;
    zone: string;
    catalog?: PortalCatalogEntry[];
  }>,
) => {
  try {
    const { raw, sourceId, zone, catalog } = message.data;
    self.postMessage({ candidates: parseIcs(raw, sourceId, zone, catalog) });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : 'Không đọc được ICS.',
    });
  }
};
