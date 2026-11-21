import { Github, ExternalLink } from 'lucide-react';
import { developerAttribution, attributionUrl } from '@/config/developer';

export function AppFooter({ year }: { year: number }) {
  const github = attributionUrl(developerAttribution.githubUrl);
  const portfolio = attributionUrl(developerAttribution.portfolioUrl);
  const name = developerAttribution.ownerName.trim() || 'DuckLock';
  return (
    <footer className="app-footer" aria-label="Thông tin MyUIT">
      <span className="footer-attribution">
        © {year} MyUIT · Phát triển bởi{' '}
        {portfolio ? (
          <a href={portfolio} target="_blank" rel="noopener noreferrer">
            {name}
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        ) : (
          <span>{name}</span>
        )}
        {github && (
          <a
            href={github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub của tác giả"
          >
            <Github size={14} />
          </a>
        )}
      </span>
      <span>
        Sản phẩm hỗ trợ học tập cho sinh viên trường UIT, không phải sản phẩm chính thức của trường.
      </span>
    </footer>
  );
}
