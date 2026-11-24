'use client';

import { useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { navigation, normalizeRoomCode } from './routes';

const normalize = (value: string) =>
  value
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replaceAll('đ', 'd')
    .trim();

export function OverviewSearch({
  launch,
  focus,
}: {
  launch: (href: string) => void;
  focus: (room: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const term = normalize(query);
  const matches = term
    ? navigation
        .filter(
          (item) =>
            item.href !== '/' &&
            item.href !== '/campus-services' &&
            normalize(item.label).includes(term),
        )
        .slice(0, 5)
    : [];
  const room = /^[\p{L}\d-]+\.\d+[\p{L}\d-]*$/u.test(query.trim())
    ? normalizeRoomCode(query)
    : null;

  function choose(action: () => void) {
    setOpen(false);
    setQuery('');
    action();
  }

  return (
    <form
      className="campus-overview-search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (matches[0]) choose(() => launch(matches[0]!.href));
        else if (room) choose(() => focus(room));
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false);
      }}
    >
      <Search size={17} aria-hidden="true" />
      <input
        type="search"
        aria-label="Tìm công cụ hoặc phòng học"
        value={query}
        maxLength={120}
        placeholder="Tìm công cụ hoặc phòng học…"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
      />
      {open && term && (
        <div className="campus-search-results" aria-label="Kết quả tìm kiếm">
          {matches.map((item) => (
            <button
              type="button"
              key={item.href}
              onClick={() => choose(() => launch(item.href))}
            >
              {item.label}
            </button>
          ))}
          {room && (
            <button type="button" onClick={() => choose(() => focus(room))}>
              Tìm {room} trên bản đồ{' '}
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          )}
          {!matches.length && !room && (
            <p role="status">Không tìm thấy công cụ phù hợp.</p>
          )}
        </div>
      )}
    </form>
  );
}
