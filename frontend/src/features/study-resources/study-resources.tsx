import { ExternalLink } from 'lucide-react';
import { studyResources, type StudyResource } from '@/config/study-resources';
import { StudyResourceLogo } from './study-resource-logo';
import './styles/study-resources.css';

export function StudyResources({
  resources = studyResources,
}: {
  resources?: readonly StudyResource[];
}) {
  const ordered = [...resources].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.id.localeCompare(b.id, 'en'),
  );
  return (
    <section
      className="study-resources"
      aria-labelledby="study-resources-title"
    >
      <header className="study-resources-heading">
        <h1 id="study-resources-title">Tài liệu học tập</h1>
        <p>
          Khám phá các website, kho tài liệu và kênh chia sẻ kiến thức hữu ích
          cho sinh viên UIT.
        </p>
        <p>Các đường dẫn bên ngoài MyUIT cần kết nối Internet.</p>
      </header>
      {ordered.length === 0 ? (
        <p className="study-resources-empty">
          Chưa có nguồn tài liệu học tập nào.
        </p>
      ) : (
        <ul className="study-resources-grid">
          {ordered.map((resource, index) => (
            <li key={resource.id} className={`study-resource-item${index === 0 || index === 3 ? ' winter-corner' : ''}`}>
              <a
                className="study-resource-card"
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-labelledby={`resource-${resource.id}-name`}
                aria-describedby={`resource-${resource.id}-description study-resources-new-tab`}
              >
                <div className="study-resource-content">
                  <StudyResourceLogo logo={resource.logo} />
                  <h2 id={`resource-${resource.id}-name`}>{resource.name}</h2>
                  <span className="study-resource-url">
                    {resource.displayUrl}
                    <ExternalLink size={16} aria-hidden="true" />
                  </span>
                  <p id={`resource-${resource.id}-description`}>
                    {resource.description}
                  </p>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
      <span className="sr-only" id="study-resources-new-tab">
        Mở trong tab mới.
      </span>
    </section>
  );
}
