const variantClass = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-container disabled:bg-surface-container-highest disabled:text-on-surface-variant',
  secondary:
    'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container disabled:text-on-surface-variant',
  ghost:
    'bg-transparent text-on-surface-variant hover:bg-surface-container-low disabled:text-outline-variant',
  danger:
    'bg-error text-on-error hover:opacity-90 disabled:bg-error-container disabled:text-on-error-container',
};

const sizeClass = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-5 text-base',
};

export default function Button({
  type = 'button',
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold shadow-sm transition-colors disabled:cursor-not-allowed ${variantClass[variant]} ${sizeClass[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

