import { Github, Mail } from 'lucide-react';
import { authorContactHref, authorCredits } from '@/config/author-credits';
import './styles/author-introduction.css';

export function AuthorIntroduction({
  standalone = false,
}: {
  standalone?: boolean;
}) {
  const contact = authorContactHref(authorCredits.contactEmail);
  return (
    <div className="author-introduction">
      {standalone && <h1>Giới thiệu tác giả</h1>}
      <div className="author-grid">
        {authorCredits.authors.map((author) => (
          <article key={author.username} className="author-card">
            <div>
              <strong>{author.username}</strong>
              <a
                className="button secondary author-github"
                href={author.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Mở GitHub của ${author.username}`}
              >
                <Github size={17} aria-hidden="true" />
              </a>
            </div>
            <p lang="en">{author.roles.join(' · ')}</p>
          </article>
        ))}
      </div>
      <div className="author-contact">
        {contact && (
          <a className="button secondary" href={contact}>
            <Mail size={16} aria-hidden="true" /> Liên hệ qua email
          </a>
        )}
      </div>
    </div>
  );
}
