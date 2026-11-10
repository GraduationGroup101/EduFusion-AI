import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { betaService } from '../../services/beta';
import { useT } from '../../i18n';

export default function BetaEntry({ admin = false }) {
  const [enabled, setEnabled] = useState(false);
  const t = useT();
  useEffect(() => {
    let cancelled = false;
    betaService.campaign().then(({ data }) => {
      if (!cancelled) setEnabled(data.enabled && (admin || data.campaigns?.length > 0));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [admin]);
  if (!enabled) return null;
  return <Link className="button-outline my-3" to={admin ? '/dashboard/admin/beta' : '/beta/request'}>
    {t(admin ? 'beta.admin' : 'beta.request')}
  </Link>;
}
