import type { FamilyProfileResponse } from '@mogzit/contracts';
import { useT } from '../../i18n';

export function Completion({ profile }: { profile: Pick<FamilyProfileResponse, 'completion'> }) {
  const t = useT();
  const { percent, missing } = profile.completion;
  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1">
        <span className="font-medium">
          {t('family.complete')}: {percent}%
        </span>
        <progress className="accent-primary h-2 w-full" max={100} value={percent} />
      </label>
      {missing.length > 0 && (
        <p className="text-muted text-sm">
          {t('family.missing')} {missing.map((item) => t(`family.item.${item}`)).join(', ')}
        </p>
      )}
    </div>
  );
}
