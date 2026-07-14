export default function ComboBox({
  id,
  label,
  options = [],
  placeholder,
  error,
  helperText,
  className = '',
  selectClassName = '',
  ...props
}) {
  const describedBy = error || helperText ? `${id}-description` : undefined;

  return (
    <div className={`w-full ${className}`}>
      {label ? (
        <label
          htmlFor={id}
          className="mb-1 block text-sm font-medium text-on-surface"
        >
          {label}
        </label>
      ) : null}

      <select
        id={id}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        className={`h-10 w-full rounded-lg border bg-surface px-3 text-sm outline-none transition-all focus:ring-1 ${
          error
            ? 'border-error focus:border-error focus:ring-error'
            : 'border-outline-variant focus:border-secondary focus:ring-secondary'
        } ${selectClassName}`}
        {...props}
      >
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => {
          const value =
            typeof option === 'string' ? option : option.value ?? option.label;
          const labelText = typeof option === 'string' ? option : option.label;

          return (
            <option key={value} value={value}>
              {labelText}
            </option>
          );
        })}
      </select>

      {error || helperText ? (
        <p
          id={describedBy}
          className={`mt-1 text-xs ${
            error ? 'text-error' : 'text-on-surface-variant'
          }`}
        >
          {error || helperText}
        </p>
      ) : null}
    </div>
  );
}

