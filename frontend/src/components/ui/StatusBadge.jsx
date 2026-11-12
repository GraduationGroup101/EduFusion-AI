import { useT } from '../../i18n';
const tones = {
  high: 'danger', offline: 'danger', unavailable: 'danger', error: 'danger',
  medium: 'warning', warning: 'warning', neutral: 'neutral', checking: 'neutral',
  low: 'success', online: 'success', success: 'success', live: 'success',
};

export function statusLabel(status, t) {
  const key = 'statusBadge.' + String(status || '').toLowerCase();
  const label = t(key);
  return label === key ? status || t('statusBadge.unknown') : label;
}

export default function StatusBadge({ status, children }) {
  const localize = useT();
  const key = String(status || '').toLowerCase();
  return <span className={`status-badge status-${tones[key] || 'neutral'}`}>
    <span className="status-dot" aria-hidden="true" />
    {children || statusLabel(status, localize)}
  </span>;
}
