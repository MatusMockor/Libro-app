import { t } from '../i18n';

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;

export function clockOf(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / SECONDS_PER_HOUR);
  const minutes = Math.floor((seconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const rest = seconds % SECONDS_PER_MINUTE;
  if (hours === 0) {
    return t('reading.duration.clock', { minutes, seconds: twoDigits(rest) });
  }

  return t('reading.duration.clockWithHours', {
    hours,
    minutes: twoDigits(minutes),
    seconds: twoDigits(rest),
  });
}

export function durationOf(totalSeconds: number): string {
  const minutes = Math.floor(Math.max(0, totalSeconds) / SECONDS_PER_MINUTE);
  if (minutes === 0) {
    return t('reading.duration.underMinute');
  }

  const hours = Math.floor(minutes / SECONDS_PER_MINUTE);
  if (hours === 0) {
    return t('reading.duration.minutes', { minutes });
  }

  return t('reading.duration.hoursMinutes', {
    hours,
    minutes: minutes % SECONDS_PER_MINUTE,
  });
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}
