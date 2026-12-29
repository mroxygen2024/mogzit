const variants = {
  primary: 'bg-primary text-white hover:bg-primary-hover',
  secondary: 'border border-primary text-primary hover:bg-soft',
  danger: 'bg-danger text-white',
};
export type ButtonVariant = keyof typeof variants;

/** Also use on a router <Link> that should look like a button. */
export const buttonClasses = (variant: ButtonVariant = 'primary') =>
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]}`;
