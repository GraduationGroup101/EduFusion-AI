import { useLanguage, useT } from '../i18n';
import { formatPercent } from '../lib/scenario';
import StatusBadge, { statusLabel } from '../components/ui/StatusBadge';
import LearnerHome from './LearnerHome';
import PageHeader from '../components/ui/PageHeader';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { dashboardService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Users, BookOpen, AlertTriangle, TrendingUp } from 'lucide-react';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const RISK_COLORS = { HIGH: '#b42332', MEDIUM: '#ad791f', LOW: '#398461' };

// The risk colour is a warning: it only applies when there is something at risk.
const StatCard = ({ icon: Icon, label, value, color: requested, delay }) => {
  const { lang } = useLanguage();
  const risk = requested === "#b42332" && value > 0;
  const color = requested === "#b42332" && !risk ? "#398461" : requested;
  return (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay }}
    className={`glass rounded-2xl p-5 metric-card ${risk ? "is-risk" : ""}`}
  >
    <div className="flex items-start justify-between">
      <div>
        <p className="text-light-accent/50 text-xs font-mono uppercase tracking-wider mb-1">{label}</p>
        <p className="font-display text-3xl font-bold text-light-accent">
          {value?.toLocaleString(lang) ?? '—'}
        </p>
      </div>
      <div className="metric-icon w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${color}20` }}>
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
    </div>
  </motion.div>
  );
};

export default function DashboardHome() {
  const localize = useT();
  const { lang } = useLanguage();
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [studentSummary, setStudentSummary] = useState(null);
  const [predictions, setPredictions] = useState([]);
  const [riskDist, setRiskDist] = useState([]);
  const [courseStats, setCourseStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true); setLoadError('');
      try {
        if (user?.role === 'student') {
          const { data } = await dashboardService.getStudentSummary();
          if (!cancelled) { setStudentSummary(data); setPredictions(data.predictions || []); }
          return;
        }
        if (user?.role !== 'admin') return;
        const results = await Promise.allSettled([
          dashboardService.getStats(), dashboardService.getRecentPredictions(8),
          dashboardService.getRiskDistribution(), dashboardService.getCourseStats(),
        ]);
        if (cancelled) return;
        if (results[0].status === 'fulfilled') setStats(results[0].value.data);
        if (results[1].status === 'fulfilled') setPredictions(results[1].value.data);
        if (results[2].status === 'fulfilled') setRiskDist(results[2].value.data.map(d => ({ name: d.risk_level, value: parseInt(d.count) })));
        if (results[3].status === 'fulfilled') setCourseStats(results[3].value.data.map(d => ({ name: d.code_module, enrollments: parseInt(d.enrollments) })));
        if (results.some(result => result.status === 'rejected')) setLoadError(localize("dashboardHome.some_dashboard_data_could_not_be"));
      } catch {
        if (!cancelled) setLoadError(localize("dashboardHome.your_academic_data_could_not_be"));
      } finally { if (!cancelled) setLoading(false); }
    };
    load();
    return () => { cancelled = true; };
  }, [user?.role, reload]);
  const errorNotice = loadError && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm">
    <p>{loadError}</p><button onClick={() => setReload(value => value + 1)} className="mt-2 underline">{localize("dashboardHome.try_again")}</button>
  </div>;

  if (user?.role === 'learner') return <LearnerHome />;

  if (!['student', 'admin'].includes(user?.role)) {
    return <div className="p-6"><PageHeader title={localize("dashboardHome.my_workspace")} description={localize("dashboardHome.your_learning_tools_are_available_in")} /></div>;
  }

  if (user?.role === 'student') {
    const highestRisk = studentSummary?.highestRisk;

    return (
      <div className="p-6 space-y-6">
        {errorNotice}
        <PageHeader title={localize("dashboardHome.my_academic_status")} description={localize("dashboardHome.welcome_back_your_learning_in_perspective", { arg1: user?.student_name || user?.username })}><StatusBadge status="neutral">{localize("dashboardHome.private_workspace")}</StatusBadge></PageHeader>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard icon={BookOpen} label={localize("dashboardHome.my_enrollments")} value={studentSummary?.totalEnrollments} color="#087F75" delay={0.1} />
          <StatCard icon={TrendingUp} label={localize("dashboardHome.my_predictions")} value={studentSummary?.predictionCount} color="#C85140" delay={0.15} />
          <StatCard icon={AlertTriangle} label={localize("dashboardHome.at_risk_courses")} value={studentSummary?.atRiskCount} color="#b42332" delay={0.2} />
        </div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
          className="glass rounded-2xl p-5 glow-border">
          <h3 className="font-display text-sm font-semibold text-light-accent mb-4">{localize("dashboardHome.current_risk_summary")}</h3>
          {highestRisk ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-light-accent/40 text-xs font-mono uppercase mb-1">{localize("dashboardHome.course")}</p>
                <p className="text-light-accent font-medium">{highestRisk.code_module} / {highestRisk.code_presentation}</p>
              </div>
              <div>
                <p className="text-light-accent/40 text-xs font-mono uppercase mb-1">{localize("dashboardHome.risk_level")}</p>
                <p className="text-light-accent font-medium">{statusLabel(highestRisk.risk_level, localize)}</p>
              </div>
              <div>
                <p className="text-light-accent/40 text-xs font-mono uppercase mb-1">{localize("dashboardHome.probability")}</p>
                <p className="text-light-accent font-medium">{formatPercent(highestRisk.risk_probability, lang)}</p>
              </div>
              <div>
                <p className="text-light-accent/40 text-xs font-mono uppercase mb-1">{localize("dashboardHome.day")}</p>
                <p className="text-light-accent font-medium">{highestRisk.day_of_course}</p>
              </div>
            </div>
          ) : (
            <div className="h-24 flex items-center justify-center text-light-accent/30 text-sm">
              {loading ? localize("dashboardHome.loading") : <span className="text-center">{localize("dashboardHome.no_prediction_yet")}{' '}
                <Link to="/dashboard/my-prediction" className="font-semibold text-secondary hover:underline">{localize("dashboardHome.see_your_prediction_in_edupredict")}</Link></span>}
            </div>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="glass rounded-2xl p-5 glow-border">
          <h3 className="font-display text-sm font-semibold text-light-accent mb-4">{localize("dashboardHome.my_courses")}</h3>
          {studentSummary?.enrollments?.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {studentSummary.enrollments.map((item) => (
                <div key={item.enrollment_id} className="border border-border rounded-xl p-4 bg-surface/30">
                  <p className="text-light-accent font-medium">{item.code_module}</p>
                  <p className="text-light-accent/40 text-xs font-mono">{item.code_presentation}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-24 flex items-center justify-center text-light-accent/30 text-sm">{localize("dashboardHome.no_enrollments_found")}</div>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {errorNotice}
      {/* Header */}
      <PageHeader title={localize("landing.dashboard")} description={localize("dashboardHome.welcome_back_a_clearer_view_of", { arg1: user?.username })}><StatusBadge status={loading ? "checking" : loadError ? "warning" : "success"}>{loading ? localize("dashboardHome.refreshing_data") : loadError ? localize("dashboardHome.check_connection") : localize("dashboardHome.up_to_date")}</StatusBadge></PageHeader>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label={localize("dashboardHome.total_students")} value={stats?.totalStudents} color="#087F75" delay={0.1} />
        <StatCard icon={BookOpen} label={localize("dashboardHome.enrollments")} value={stats?.totalEnrollments} color="#C85140" delay={0.15} />
        <StatCard icon={TrendingUp} label={localize("dashboardHome.current_predictions")} value={stats?.recentPredictions} color="#087F75" delay={0.2} />
        <StatCard icon={AlertTriangle} label={localize("dashboardHome.current_at_risk_courses")} value={stats?.atRiskStudents} color="#b42332" delay={0.25} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Risk Distribution Pie */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className="glass rounded-2xl p-5 glow-border">
          <h3 className="font-display text-sm font-semibold text-light-accent mb-4">{localize("dashboardHome.risk_distribution")}</h3>
          {riskDist.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie isAnimationActive={false} data={riskDist} cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={3} dataKey="value" nameKey={entry => statusLabel(entry.name, localize)}>
                  {riskDist.map((entry, i) => (
                    <Cell key={i} fill={RISK_COLORS[entry.name.toUpperCase()] || '#087F75'} />
                  ))}
                </Pie>
                <Tooltip formatter={value => Number(value).toLocaleString(lang)} contentStyle={{ background: '#FFFFFF', border: '1px solid #DDE6DF', borderRadius: 8, color: '#193C37', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-40 flex items-center justify-center text-light-accent/30 text-sm">{localize("dashboardHome.no_data")}</div>
          )}
          <ul aria-label={localize("dashboardHome.risk_distribution_legend")} className="flex flex-wrap gap-2 mt-2">
            {Object.entries(RISK_COLORS).map(([k, v]) => (
              <li key={k} className="flex items-center gap-1 text-xs text-light-accent/60">
                <span className="w-2 h-2 rounded-full" style={{ background: v }} />
                {statusLabel(k, localize)}
              </li>
            ))}
          </ul>
        </motion.div>

        {/* Course Enrollment Bar */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
          className="glass rounded-2xl p-5 glow-border lg:col-span-2">
          <h3 className="font-display text-sm font-semibold text-light-accent mb-4">{localize("dashboardHome.enrollments_by_course")}</h3>
          {courseStats.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={courseStats}>
                <XAxis dataKey="name" tick={{ fill: '#193C37', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={value => value.toLocaleString(lang)} tick={{ fill: '#087F75', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={value => Number(value).toLocaleString(lang)} cursor={{ fill: 'rgba(8,127,117,0.06)' }} contentStyle={{ background: '#FFFFFF', border: '1px solid #DDE6DF', borderRadius: 8, color: '#193C37', fontSize: 12 }} />
                <Bar isAnimationActive={false} dataKey="enrollments" name={localize("dashboardHome.enrollments")} fill="#087F75" radius={[4, 4, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-40 flex items-center justify-center text-light-accent/30 text-sm">{localize("dashboardHome.no_data")}</div>
          )}
        </motion.div>
      </div>

      {/* Recent Predictions Table */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
        className="glass rounded-2xl p-5 glow-border">
        <h3 className="font-display text-sm font-semibold text-light-accent mb-4">{localize("dashboardHome.recent_predictions")}</h3>
        {predictions.length > 0 ? (
          <div className="table-scroll" role="region" aria-label={localize("dashboardHome.recent_predictions_2")} tabIndex={0}>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-border">
                  {['dashboardHome.student', 'dashboardHome.course', 'adminPages.risk_level', 'dashboardHome.probability', 'dashboardHome.action', 'dashboardHome.date'].map(h => (
                    <th key={h} className="pb-3 pr-4 text-xs font-mono text-muted uppercase tracking-wider">{localize(h)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {predictions.map((p) => (
                  <tr key={p.id} className="hover:bg-white/5 transition-colors">
                    <td className="py-3 pr-4 text-light-accent font-medium">{p.student_name || '—'}</td>
                    <td className="py-3 pr-4 text-light-accent/60 font-mono text-xs">{p.code_module}</td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={p.risk_level} />
                    </td>
                    <td className="py-3 pr-4 text-light-accent/70 font-mono text-xs">
                      {p.risk_probability != null ? formatPercent(p.risk_probability, lang) : '—'}
                    </td>
                    <td className="py-3 pr-4 text-light-accent/50 text-xs table-action">{p.recommended_action || '—'}</td>
                    <td className="py-3 text-light-accent/30 text-xs font-mono">
                      {new Date(p.created_at).toLocaleDateString(lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-24 flex items-center justify-center text-light-accent/30 text-sm">
            {loading ? localize("dashboardHome.loading") : localize("dashboardHome.no_predictions_yet")}
          </div>
        )}
      </motion.div>
    </div>
  );
}
