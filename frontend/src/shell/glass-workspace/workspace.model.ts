import { navigation } from '@/shell/navigation/routes';
export type Entry = {
  id: string;
  href: string;
  search: string;
  expanded: boolean;
};
export const moduleFor = (href: string) =>
  navigation.find(
    (n) => n.href !== '/' && (href === n.href || href.startsWith(n.href + '/')),
  );
export const expandedByDefault = (id: string) =>
  ['registration', 'academic', 'settings', 'dashboard'].includes(id);
