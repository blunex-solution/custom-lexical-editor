import TextField from './TextField';

export default function TimeField({ leftIcon = 'schedule', ...props }) {
  return <TextField type="time" leftIcon={leftIcon} {...props} />;
}
