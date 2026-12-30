import { useId, type ReactNode } from 'react';
import { Accordion, Card } from '../../components/ui';
import { useT } from '../../i18n';

function Section({
  title,
  intro,
  titleAs: Heading = 'h2',
  children,
}: {
  title: string;
  intro?: string;
  titleAs?: 'h1' | 'h2';
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-8">
      <div className="max-w-2xl">
        <Heading id={id} className="text-title md:text-display font-bold text-balance">
          {title}
        </Heading>
        {intro && <p className="text-muted mt-2">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

const steps = ['1', '2', '3'] as const;

export function HowItWorks({ titleAs }: { titleAs?: 'h1' }) {
  const t = useT();
  // Card headings follow the section heading so that no level is skipped.
  const Sub = titleAs ? 'h2' : 'h3';
  return (
    <Section title={t('home.how.title')} intro={t('home.how.intro')} titleAs={titleAs}>
      <div className="grid gap-4 md:grid-cols-2">
        {(['family', 'nanny'] as const).map((side) => (
          <Card key={side} className="p-6">
            <Sub className="text-primary mb-5 text-lg font-semibold">{t(`home.how.${side}`)}</Sub>
            <ol className="flex flex-col gap-5">
              {steps.map((step) => (
                <li key={step} className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="bg-soft text-primary flex size-9 shrink-0 items-center justify-center rounded-full font-bold"
                  >
                    {step}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold">{t(`home.how.${side}.${step}.title`)}</p>
                    <p className="text-muted">{t(`home.how.${side}.${step}.body`)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        ))}
      </div>
    </Section>
  );
}

export function TrustAndSafety() {
  const t = useT();
  return (
    <Section title={t('home.trust.title')} intro={t('home.trust.intro')}>
      <ul className="grid gap-4 md:grid-cols-3">
        {(['fayda', 'liveness', 'screening'] as const).map((check) => (
          <li key={check} className="bg-soft rounded-card min-w-0 p-6">
            <h3 className="text-lg font-semibold">{t(`home.trust.${check}.title`)}</h3>
            <p className="mt-2">{t(`home.trust.${check}.body`)}</p>
          </li>
        ))}
      </ul>
      <p className="border-accent border-l-4 pl-4 font-medium">{t('home.trust.note')}</p>
    </Section>
  );
}

export function Benefits() {
  const t = useT();
  return (
    <Section title={t('home.benefits.title')}>
      <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
        {(['clear', 'money', 'privacy', 'phone'] as const).map((benefit) => (
          <li key={benefit} className="border-line min-w-0 border-t pt-4">
            <h3 className="text-lg font-semibold">{t(`home.benefits.${benefit}.title`)}</h3>
            <p className="text-muted mt-1">{t(`home.benefits.${benefit}.body`)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function Faq() {
  const t = useT();
  return (
    <Section title={t('home.faq.title')}>
      <Accordion
        items={(['who', 'agency', 'pay', 'verified', 'license'] as const).map((q) => ({
          title: t(`home.faq.${q}.q`),
          content: t(`home.faq.${q}.a`),
        }))}
      />
    </Section>
  );
}
