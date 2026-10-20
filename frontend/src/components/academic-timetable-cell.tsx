import type { CSSProperties, ReactNode } from 'react';

// Both date modes retain native academic row spans and identical inner geometry.
export function AcademicTimetableCell({
  span = 1,
  date,
  children,
}: {
  span?: number;
  date?: string;
  children?: ReactNode;
}) {
  return (
    <td
      rowSpan={span}
      data-date={date}
      style={{ '--academic-period-span': span } as CSSProperties}
    >
      {children && <div className="semester-cell-content">{children}</div>}
    </td>
  );
}
