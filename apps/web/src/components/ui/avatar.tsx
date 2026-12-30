import { useState } from 'react';
import { cn } from '../../lib/cn';

const sizes = { sm: 'size-8 text-xs', md: 'size-11 text-sm', lg: 'size-16 text-lg' };

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  const picked = words.length > 1 ? [words[0]!, words.at(-1)!] : words;
  return picked
    .map((word) => [...word][0] ?? '')
    .join('')
    .toUpperCase();
};

/** Shows initials when there is no picture or it fails to load. */
export function Avatar({
  name,
  src,
  size = 'md',
}: {
  name: string;
  src?: string;
  size?: keyof typeof sizes;
}) {
  const [failed, setFailed] = useState<string>();
  const box = cn('inline-block shrink-0 rounded-full', sizes[size]);
  if (src && src !== failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(src)}
        className={cn(box, 'object-cover')}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        box,
        'bg-soft text-primary inline-flex items-center justify-center font-semibold',
      )}
    >
      {initials(name)}
    </span>
  );
}
