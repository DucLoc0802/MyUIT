import { parseIcs } from '../lib/ics-calendar';
self.onmessage = (
  message: MessageEvent<{ raw: string; sourceId: string; zone: string }>,
) => {
  try {
    const { raw, sourceId, zone } = message.data;
    self.postMessage({ candidates: parseIcs(raw, sourceId, zone) });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : 'Không đọc được ICS.',
    });
  }
};
