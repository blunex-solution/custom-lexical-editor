import TextField from './TextField';

export default function DateField({ leftIcon = 'calendar_today', ...props }) {
  return <TextField type="date" leftIcon={leftIcon} {...props} />;
}

