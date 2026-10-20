'use client';
import {
  cloneElement,
  isValidElement,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

export function SidebarHint({
  compact,
  label,
  children,
}: {
  compact: boolean;
  label: string;
  children: ReactNode;
}) {
  const id = useId();
  const [position, setPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);
  return (
    <div
      className="sidebar-hint"
      onMouseEnter={(e) => {
        if (!compact) return;
        const box = e.currentTarget.getBoundingClientRect();
        setPosition({ left: box.right + 12, top: box.top + box.height / 2 });
      }}
      onMouseLeave={() => setPosition(null)}
      onFocusCapture={(e) => {
        if (!compact) return;
        const box = e.currentTarget.getBoundingClientRect();
        setPosition({ left: box.right + 12, top: box.top + box.height / 2 });
      }}
      onBlurCapture={() => setPosition(null)}
      onClick={() => setPosition(null)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setPosition(null);
      }}
    >
      {isValidElement(children)
        ? cloneElement(
            children as ReactElement<{ 'aria-describedby'?: string }>,
            {
              'aria-describedby': compact && position ? id : undefined,
            },
          )
        : children}
      {compact &&
        position &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            className="sidebar-tooltip"
            style={position}
          >
            {label}
          </span>,
          document.body,
        )}
    </div>
  );
}
