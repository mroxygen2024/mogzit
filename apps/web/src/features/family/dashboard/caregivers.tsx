import type { DashboardCaregiver } from '@mogzit/contracts';
import { Link } from 'react-router';
import { Avatar, Badge, buttonClasses, Card, CardGrid } from '../../../components/ui';
import { useT, type MessageKey } from '../../../i18n';
import { CredentialBadges } from '../../credentials';

/** The first rate the caregiver set, always with its unit. */
function rateOf(caregiver: DashboardCaregiver): [string, MessageKey] | null {
  if (caregiver.hourlyRate) return [caregiver.hourlyRate, 'profile.rate.hour'];
  if (caregiver.dailyRate) return [caregiver.dailyRate, 'profile.rate.day'];
  if (caregiver.monthlyRate) return [caregiver.monthlyRate, 'profile.rate.month'];
  return null;
}

export function Caregivers({
  items,
  cityMissing,
}: {
  items: DashboardCaregiver[];
  cityMissing: boolean;
}) {
  const t = useT();
  return (
    <section aria-labelledby="dash-caregivers" className="flex flex-col gap-3">
      <h2 id="dash-caregivers" className="text-lg font-semibold">
        {t('dash.caregivers')}
      </h2>
      {items.length > 0 ? (
        <CardGrid>
          {items.map((caregiver) => {
            const rate = rateOf(caregiver);
            return (
              <Card key={caregiver.id} className="flex flex-col gap-4 p-5">
                <div className="flex items-center gap-3">
                  <Avatar name={caregiver.displayName} />
                  <div className="min-w-0">
                    <h3 className="font-semibold break-words">{caregiver.displayName}</h3>
                    <p className="text-muted text-sm">{caregiver.area}</p>
                  </div>
                </div>
                <div className="text-sm">
                  <p>
                    {t('dash.caregivers.years')} {caregiver.experienceYears}
                  </p>
                  {rate && (
                    <p>
                      ETB {rate[0]} {t(rate[1])}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-start gap-2">
                  <Badge tone="success">{t('profile.verify.done')}</Badge>
                  <CredentialBadges badges={caregiver.badges} />
                </div>
              </Card>
            );
          })}
        </CardGrid>
      ) : (
        <Card className="flex flex-col items-start gap-4 p-5">
          <p className="text-muted">
            {t(cityMissing ? 'dash.caregivers.noCity' : 'dash.caregivers.empty')}
          </p>
          {cityMissing && (
            <Link to="/family/profile" className={buttonClasses('secondary')}>
              {t('dash.caregivers.addCity')}
            </Link>
          )}
        </Card>
      )}
    </section>
  );
}
