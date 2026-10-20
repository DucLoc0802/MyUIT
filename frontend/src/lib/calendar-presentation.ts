import type { DemoEvent } from '../demo/fixtures';

export const calendarEventTitle = (event: DemoEvent) =>
  event.importedClass?.name || event.title;
