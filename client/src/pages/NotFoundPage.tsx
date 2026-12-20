import { ArrowLeft, FileX } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Logo';

interface NotFoundPageProps {
  title?: string;
  message?: string;
}

export function NotFoundPage({
  title = 'Page not found',
  message = 'The page you’re looking for doesn’t exist or has moved.',
}: NotFoundPageProps) {
  useEffect(() => {
    document.title = `${title} – Ajaia Docs`;
  }, [title]);

  return (
    <div className="not-found">
      <Link to="/" className="not-found__logo" aria-label="Ajaia Docs home">
        <Logo />
      </Link>
      <main className="not-found__card">
        <div className="not-found__art" aria-hidden="true">
          <span className="not-found__sheet not-found__sheet--back" />
          <span className="not-found__sheet not-found__sheet--mid" />
          <span className="not-found__icon">
            <FileX size={30} />
          </span>
        </div>
        <p className="not-found__code">404</p>
        <h1 className="not-found__title">{title}</h1>
        <p className="not-found__message">{message}</p>
        <Link to="/" className="btn btn--primary">
          <ArrowLeft size={16} /> Back to documents
        </Link>
      </main>
      <p className="not-found__foot">Need access? Ask the document owner to share it with you.</p>
    </div>
  );
}
