import { Link } from 'react-router';
import { buttonClasses } from '../components/ui';
import { useT } from '../i18n';

export function Home() {
  const t = useT();
  return (
    <section className="flex flex-col items-start gap-6 py-8">
      <h1 className="max-w-xl text-3xl font-bold md:text-4xl">{t('home.title')}</h1>
      <Link to="/explore" className={buttonClasses()}>
        {t('home.cta')}
      </Link>
    </section>
  );
}
