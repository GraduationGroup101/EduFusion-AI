import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useT } from '../../i18n';
import { feedbackStatus } from '../../services/betaFeedback';
import { adminFeedback } from '../../services/feedbackAdmin';

const learnerVisible = async () => {
  const status = await feedbackStatus();
  return status.accepting === true || status.has_submission === true;
};
const adminVisible = async () => {
  const status = await adminFeedback.status();
  return status.enabled && (status.analytics || status.triage);
};

// Keep the page modules lazy. Hide navigation until the status check succeeds.
function FeedbackLink({ check, to, label, className }) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let active = true;
    check().then(result => { if (active) setVisible(result); }).catch(() => {});
    return () => { active = false; };
  }, [check]);
  return visible ? <Link className={className} to={to}>{t(label)}</Link> : null;
}

export function FeedbackEntry() {
  return <FeedbackLink check={learnerVisible} to="/dashboard/beta/feedback" label="bf.entry" className="button-outline inline-block" />;
}

export function FeedbackAdminEntry() {
  return <FeedbackLink check={adminVisible} to="/dashboard/admin/beta-feedback" label="bfa.title" className="button-outline my-3" />;
}
