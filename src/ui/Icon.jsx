export default function Icon({ name, filled = false, className = '', ...props }) {
  return (
    <span
      className={`material-symbols-outlined ${filled ? 'filled' : ''} ${className}`}
      aria-hidden="true"
      {...props}
    >
      {name}
    </span>
  );
}
