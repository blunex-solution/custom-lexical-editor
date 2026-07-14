import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';

export default function TextField({
  id,
  label,
  error,
  helperText,
  leftIcon,
  rightIcon,
  className = '',
  inputClassName = '',
  value,
  onChange,
  onCompositionStart,
  onCompositionEnd,
  ...props
}) {
  const describedBy = error || helperText ? `${id}-description` : undefined;
  const isControlled = value !== undefined;
  const [displayValue, setDisplayValue] = useState(() => String(value ?? ''));
  const isComposingRef = useRef(false);

  useEffect(() => {
    if (isControlled && !isComposingRef.current) {
      setDisplayValue(String(value ?? ''));
    }
  }, [isControlled, value]);

  const handleCompositionStart = useCallback(
    (event) => {
      isComposingRef.current = true;
      onCompositionStart?.(event);
    },
    [onCompositionStart],
  );

  const handleCompositionEnd = useCallback(
    (event) => {
      isComposingRef.current = false;
      onCompositionEnd?.(event);
      onChange?.(event);
    },
    [onChange, onCompositionEnd],
  );

  const handleChange = useCallback(
    (event) => {
      if (isControlled) {
        setDisplayValue(event.target.value);
      }
      if (!isComposingRef.current) {
        onChange?.(event);
      }
    },
    [isControlled, onChange],
  );

  const inputValue = isControlled ? displayValue : value;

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

      <div className="relative">
        {leftIcon ? (
          <Icon
            name={leftIcon}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-base text-on-surface-variant"
          />
        ) : null}
        <input
          {...props}
          id={id}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          value={inputValue}
          onChange={handleChange}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          className={`h-10 w-full rounded-lg border bg-surface px-3 text-sm outline-none transition-all placeholder:text-on-surface-variant/70 focus:ring-1 ${
            leftIcon ? 'pl-9' : ''
          } ${rightIcon ? 'pr-9' : ''} ${
            error
              ? 'border-error focus:border-error focus:ring-error'
              : 'border-outline-variant focus:border-secondary focus:ring-secondary'
          } ${inputClassName}`}
          {...props}
        />
        {rightIcon ? (
          <Icon
            name={rightIcon}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-base text-on-surface-variant"
          />
        ) : null}
      </div>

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

