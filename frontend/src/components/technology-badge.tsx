import type { CSSProperties } from 'react';
import {
  technologyColors,
  type PublishedTechnology,
} from '../../../backend/src/course-catalog/technology-taxonomy';
import './technology-badge.css';

export function TechnologyTags({
  items,
}: {
  items: readonly PublishedTechnology[];
}) {
  if (!items.length) return null;
  return (
    <ul
      className="technology-tags"
      aria-label="Công nghệ được đề cập trong môn học"
    >
      {items.map((item) => (
        <li key={item.id}>
          <TechnologyBadge technology={item} />
        </li>
      ))}
    </ul>
  );
}
export function TechnologyBadge({
  technology,
}: {
  technology: PublishedTechnology;
}) {
  const colors = technologyColors(technology.id);
  const style = {
    '--technology-light-bg': colors.lightBackground,
    '--technology-light-fg': colors.lightForeground,
    '--technology-dark-bg': colors.darkBackground,
    '--technology-dark-fg': colors.darkForeground,
  } as CSSProperties;
  return (
    <span className="technology-badge" style={style}>
      {technology.name}
    </span>
  );
}
