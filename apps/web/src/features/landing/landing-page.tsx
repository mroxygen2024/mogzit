import { Link } from 'react-router';
import { buttonClasses } from '../../components/ui';
import { useT } from '../../i18n';
import { Benefits, Faq, HowItWorks, TrustAndSafety } from './sections';

function Hero() {
  const t = useT();
  return (
    <section className="grid items-center gap-8 md:grid-cols-2 md:py-8">
      <div className="animate-rise flex min-w-0 flex-col gap-5">
        <h1 className="text-display font-bold tracking-tight text-balance break-words lg:text-5xl">
          {t('home.title')}
        </h1>
        <p className="text-muted text-lg">{t('home.intro')}</p>
        <div className="flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row">
          <Link to="/explore" className={buttonClasses()}>
            {t('home.cta.family')}
          </Link>
          <Link to="/register" className={buttonClasses('secondary')}>
            {t('home.cta.nanny')}
          </Link>
        </div>
        <p className="text-muted text-sm">{t('home.status')}</p>
      </div>
      <img
        src="/hero-care.svg"
        alt={t('home.art')}
        width={480}
        height={440}
        fetchPriority="high"
        className="mx-auto h-auto w-full max-w-md"
      />
    </section>
  );
}

export function LandingPage() {
  return (
    <div className="flex flex-col gap-20 md:gap-28">
      <Hero />
      <HowItWorks />
      <TrustAndSafety />
      <Benefits />
      <Faq />
    </div>
  );
}

export function HowItWorksPage() {
  return (
    <div className="flex flex-col gap-16">
      <HowItWorks titleAs="h1" />
      <TrustAndSafety />
    </div>
  );
}
