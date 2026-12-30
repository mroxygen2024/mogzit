const variants = {
  primary:
    'bg-primary text-white not-disabled:hover:bg-primary-hover not-disabled:active:bg-primary-active',
  secondary:
    'border border-primary text-primary not-disabled:hover:bg-soft not-disabled:active:bg-soft',
  ghost: 'text-ink not-disabled:hover:bg-subtle not-disabled:active:bg-line',
  danger: 'bg-danger text-white not-disabled:hover:bg-danger-hover',
};
export type ButtonVariant = keyof typeof variants;

/** Also use on a router <Link> that should look like a button. */
export const buttonClasses = (variant: ButtonVariant = 'primary') =>
  `relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-5 text-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]}`;
