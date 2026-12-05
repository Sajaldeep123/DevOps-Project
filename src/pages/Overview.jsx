import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { DashboardSkeleton } from '../components/common/Skeleton';
import { EmptyState, ErrorBanner } from '../components/common/EmptyState';
import { pipelineService } from '../services/pipelineService';
import { useAuth, useTheme } from '../context/hooks';
import {
  Activity,
  CheckCircle2,
  Clock,
  ArrowRight,
  Zap,
  RefreshCw,
  Bug,
  FlaskConical,
  TrendingUp,
  Plus,
  GitBranch,
  PlaySquare,
  History,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { cn } from '../utils/utils';

export function StatusBadge({ status }) {
  const map = {
    success: { variant: 'success', label: 'Success', dot: true },
    failed: { variant: 'error', label: 'Failed', dot: true },
    cancelled: { variant: 'neutral', label: 'Cancelled', dot: false },
    running: { variant: 'info', label: 'Running', dot: true },
    skipped: { variant: 'neutral', label: 'Skipped', dot: false },
  };
  const config = map[status] || { variant: 'neutral', label: status || 'Unknown', dot: false };
  return (
    <Badge variant={config.variant} dot={config.dot}>
      {config.label}
    </Badge>
  );
}

export default function Overview() {
  const { user, settings } = useAuth();
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    total_runs: 0,
    completed_runs: 0,
    success_runs: 0,
    failed_runs: 0,
    cancelled_runs: 0,
    running_runs: 0,
    success_rate: 0,
    avg_duration: 0,
  });
  const [recentRuns, setRecentRuns] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [stageMetrics, setStageMetrics] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [mutationStats, setMutationStats] = useState({
    total_mutations: 0,
    valid_mutations: 0,
    killed_mutations: 0,
    survived_mutations: 0,
    timeout_mutations: 0,
    mutation_score: 0,
  });
  const [comparisons, setComparisons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboardData = useCallback(async () => {
    try {
      const [statsData, trend, metrics, recent, recs, mutStats, compHistory] =
        await Promise.all([
          pipelineService.getDashboardStats(),
          pipelineService.getTrendData(),
          pipelineService.getStageMetrics(),
          pipelineService.getRecentRuns(5),
          pipelineService.getRecommendations(),
          pipelineService.getMutationStats(),
          pipelineService.getComparisonHistory(5),
        ]);
      setStats(statsData);
      setTrendData(trend);
      setStageMetrics(metrics);
      setRecentRuns(recent);
      setRecommendations(recs);
      setMutationStats(mutStats);
      setComparisons(compHistory);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data from backend.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      pipelineService.getDashboardStats(),
      pipelineService.getTrendData(),
      pipelineService.getStageMetrics(),
      pipelineService.getRecentRuns(5),
      pipelineService.getRecommendations(),
      pipelineService.getMutationStats(),
      pipelineService.getComparisonHistory(5),
    ])
      .then(([statsData, trend, metrics, recent, recs, mutStats, compHistory]) => {
        if (cancelled) return;
        setStats(statsData);
        setTrendData(trend);
        setStageMetrics(metrics);
        setRecentRuns(recent);
        setRecommendations(recs);
        setMutationStats(mutStats);
        setComparisons(compHistory);
        setError('');
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Failed to load dashboard data from backend.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!settings?.auto_refresh) return;
    const intervalSec = Math.max(5, Number(settings.refresh_interval || 30));
    const timer = setInterval(() => {
      fetchDashboardData();
    }, intervalSec * 1000);
    return () => clearInterval(timer);
  }, [settings?.auto_refresh, settings?.refresh_interval, fetchDashboardData]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <ErrorBanner
        title="Unable to load dashboard"
        message={error}
        onRetry={() => {
          setLoading(true);
          fetchDashboardData();
        }}
      />
    );
  }

  const isDark = resolvedTheme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    color: isDark ? '#f8fafc' : '#0f172a',
    borderRadius: '12px',
    fontSize: '12px',
    boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.15)',
  };

  const statusData = [
    { name: 'Success', value: stats.success_runs || 0, color: '#10b981' },
    { name: 'Failed', value: stats.failed_runs || 0, color: '#f43f5e' },
    { name: 'Cancelled', value: stats.cancelled_runs || 0, color: '#94a3b8' },
  ];
  if ((stats.running_runs || 0) > 0) {
    statusData.push({ name: 'Running', value: stats.running_runs, color: '#0ea5e9' });
  }
  const hasStatusData = statusData.some((item) => item.value > 0);

  const testStage = stageMetrics.find((s) => s.name.toLowerCase() === 'test');
  const pendingRecs = recommendations.filter((r) => !r.reviewed);
  const reviewedRecs = recommendations.filter((r) => r.reviewed);
  const latestComparison = comparisons[0] || null;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Welcome / Toolbar Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Welcome back, {user?.name || 'Engineer'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Live telemetry aggregated from your pipeline runs, test stages, mutation audits, and comparisons.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            loading={refreshing}
            onClick={handleManualRefresh}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => navigate('/runs?new=1')}
          >
            Record Pipeline Run
          </Button>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <MetricCard
          title="Total Runs"
          value={stats.total_runs}
          icon={Activity}
          iconColor="text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/60"
          subtext={`${stats.completed_runs} completed`}
        />
        <MetricCard
          title="Success Rate"
          value={stats.total_runs > 0 ? `${Math.round(stats.success_rate)}%` : '—'}
          icon={CheckCircle2}
          iconColor="text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60"
          subtext={`${stats.success_runs} passed • ${stats.failed_runs} failed`}
          subtextTone={stats.failed_runs === 0 ? 'positive' : 'warning'}
        />
        <MetricCard
          title="Avg. Duration"
          value={stats.total_runs > 0 ? `${Math.round(stats.avg_duration)}s` : '—'}
          icon={Clock}
          iconColor="text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60"
          subtext="Across all stored runs"
        />
        <MetricCard
          title="Test Stage Avg"
          value={testStage ? `${Math.round(testStage.avgDuration)}s` : '—'}
          icon={FlaskConical}
          iconColor="text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60"
          subtext={
            testStage
              ? `${Math.max(0, Math.round(100 - testStage.failureRate))}% pass • ${testStage.runs} runs`
              : 'No Test stage recorded'
          }
          subtextTone={testStage && testStage.failureRate > 10 ? 'warning' : 'neutral'}
        />
        <MetricCard
          title="Mutation Score"
          value={
            mutationStats.total_mutations > 0
              ? `${Math.round(mutationStats.mutation_score)}%`
              : '—'
          }
          icon={Bug}
          iconColor="text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60"
          subtext={
            mutationStats.total_mutations > 0
              ? `${mutationStats.killed_mutations} killed • ${mutationStats.survived_mutations} survived`
              : 'No mutation tests yet'
          }
        />
        <MetricCard
          title="Optimization ROI"
          value={
            latestComparison
              ? `${Math.round(latestComparison.improvement_percentage)}%`
              : `${pendingRecs.length}`
          }
          icon={TrendingUp}
          iconColor="text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60"
          subtext={
            latestComparison
              ? `${latestComparison.time_saved}s saved (${pendingRecs.length} pending tips)`
              : `${pendingRecs.length} pending • ${reviewedRecs.length} reviewed`
          }
          subtextTone={latestComparison ? 'positive' : 'neutral'}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Pipeline Duration Trends"
            subtitle="Historical baseline vs. projected optimized duration"
          />
          <CardContent className="h-80">
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <XAxis dataKey="date" stroke={axisColor} fontSize={12} tickLine={false} />
                  <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} unit="s" />
                  <RechartsTooltip contentStyle={tooltipStyle} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="baseline"
                    name="Baseline (s)"
                    stroke="#94a3b8"
                    strokeWidth={2}
                    dot={{ r: 3.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="optimized"
                    name="Optimized (s)"
                    stroke="#8b5cf6"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
                <Activity className="w-9 h-9 text-slate-300 dark:text-slate-700 mb-2" />
                <p className="text-sm font-medium">No trend data available yet</p>
                <p className="text-xs mt-1">Record pipeline runs to visualize duration trends.</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Execution Outcomes" subtitle="Status distribution across stored runs" />
          <CardContent className="h-80 flex flex-col items-center justify-center">
            {hasStatusData ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="46%"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip contentStyle={tooltipStyle} />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="w-9 h-9 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                <p className="text-sm font-medium">No pipeline runs recorded</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts & Insights Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Average Stage Duration"
            subtitle="Stage breakdown to spotlight execution bottlenecks"
            action={
              <Button variant="ghost" size="xs" onClick={() => navigate('/analytics')}>
                Stage Analytics <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            }
          />
          <CardContent className="h-80">
            {stageMetrics.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={stageMetrics}
                  margin={{ top: 10, right: 24, left: 10, bottom: 5 }}
                  layout="vertical"
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                  <XAxis type="number" stroke={axisColor} fontSize={12} unit="s" />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={130}
                    stroke={axisColor}
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RechartsTooltip contentStyle={tooltipStyle} cursor={{ fill: isDark ? '#1e293b' : '#f8fafc' }} />
                  <Bar dataKey="avgDuration" name="Avg Duration (s)" radius={[0, 6, 6, 0]} barSize={22}>
                    {stageMetrics.map((entry, idx) => (
                      <Cell
                        key={`bar-${idx}`}
                        fill={
                          entry.status === 'Bottleneck'
                            ? '#f59e0b'
                            : entry.status === 'High Failure'
                            ? '#f43f5e'
                            : '#8b5cf6'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
                <Clock className="w-9 h-9 text-slate-300 dark:text-slate-700 mb-2" />
                <p className="text-sm font-medium">No stage metrics recorded yet</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Optimization Insights"
            subtitle={`${pendingRecs.length} pending review`}
            action={
              <Button variant="ghost" size="xs" onClick={() => navigate('/optimization')}>
                Open Center <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            }
          />
          <CardContent className="space-y-3">
            {pendingRecs.slice(0, 3).map((rec) => (
              <div
                key={rec.id}
                onClick={() => navigate('/optimization')}
                className="p-3.5 rounded-xl border border-violet-200/70 dark:border-violet-800/40 bg-violet-50/50 dark:bg-violet-950/25 hover:bg-violet-50 dark:hover:bg-violet-950/40 transition-colors cursor-pointer"
              >
                <div className="flex justify-between items-start gap-2 mb-1.5">
                  <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm leading-snug">
                    {rec.title}
                  </h4>
                  <Badge
                    variant={
                      rec.priority === 'Critical'
                        ? 'error'
                        : rec.priority === 'High'
                        ? 'warning'
                        : 'info'
                    }
                  >
                    {rec.priority}
                  </Badge>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-2">
                  {rec.problem}
                </p>
                <div className="flex items-center text-xs font-medium text-violet-700 dark:text-violet-300">
                  <Zap className="w-3.5 h-3.5 mr-1 shrink-0" />
                  <span className="truncate">{rec.benefit}</span>
                </div>
              </div>
            ))}
            {pendingRecs.length === 0 && (
              <div className="text-center py-10 text-slate-500 dark:text-slate-400">
                <Zap className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                <p className="text-sm font-medium">No pending recommendations</p>
                <p className="text-xs mt-1 mb-3">
                  Run the pipeline analyzer to scan current stage metrics.
                </p>
                <Button variant="secondary" size="xs" onClick={() => navigate('/optimization')}>
                  Go to Optimization Center
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Pipeline Activities & Latest Execution History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader
            title="Recent Pipeline Activities"
            subtitle="Live event feed from backend records"
            icon={History}
          />
          <CardContent className="space-y-3">
            {(() => {
              const activities = [
                ...recentRuns.map((run) => ({
                  id: `act-run-${run.id}`,
                  title: `${run.workflowName} (${run.id})`,
                  detail: `Branch ${run.branch} • ${run.status} • ${run.duration}s`,
                  timestamp: run.executionDate || run.createdAt,
                  tone:
                    run.status === 'success'
                      ? 'bg-emerald-500'
                      : run.status === 'failed'
                      ? 'bg-rose-500'
                      : 'bg-slate-400',
                  path: `/runs?id=${encodeURIComponent(run.id)}`,
                })),
                ...comparisons.slice(0, 2).map((comp) => ({
                  id: `act-comp-${comp.id}`,
                  title: `ROI Calculated: ${comp.stage_name}`,
                  detail: `Saved ${comp.time_saved}s (${comp.improvement_percentage}% faster)`,
                  timestamp: comp.created_at,
                  tone: 'bg-violet-500',
                  path: '/comparison',
                })),
                ...recommendations.slice(0, 2).map((rec) => ({
                  id: `act-rec-${rec.id}`,
                  title: rec.title,
                  detail: `${rec.stage} • ${rec.reviewed ? 'Reviewed' : 'Pending'}`,
                  timestamp: rec.createdAt,
                  tone: rec.reviewed ? 'bg-sky-500' : 'bg-amber-500',
                  path: '/optimization',
                })),
              ]
                .filter((a) => a.timestamp)
                .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
                .slice(0, 6);

              if (activities.length === 0) {
                return (
                  <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">
                    No recent activity recorded in the backend yet.
                  </p>
                );
              }

              return activities.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => navigate(act.path)}
                  className="w-full text-left flex items-start gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <span className={cn('w-2 h-2 rounded-full mt-1.5 shrink-0', act.tone)} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {act.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {act.detail}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {format(new Date(act.timestamp), 'MMM d')}
                  </span>
                </button>
              ));
            })()}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Latest Execution History"
            subtitle="Most recent CI/CD runs stored in backend"
            action={
              <Button variant="secondary" size="sm" onClick={() => navigate('/runs')}>
                Manage All Runs
              </Button>
            }
          />
        {recentRuns.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 dark:text-slate-400 uppercase bg-slate-50/80 dark:bg-slate-800/50 border-y border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3 font-semibold">Run ID</th>
                  <th className="px-6 py-3 font-semibold">Workflow</th>
                  <th className="px-6 py-3 font-semibold">Branch & Commit</th>
                  <th className="px-6 py-3 font-semibold">Stages</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold">Duration</th>
                  <th className="px-6 py-3 font-semibold">Executed</th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentRuns.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => navigate(`/runs?id=${encodeURIComponent(run.id)}`)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="px-6 py-3.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {run.id}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-800 dark:text-slate-200">
                      {run.workflowName}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                        <GitBranch className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[140px]">{run.branch}</span>
                        <span className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-400">
                          {run.commitSha}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                      {run.stages?.length || 0} stages
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={run.status} />
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {run.duration}s
                    </td>
                    <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400 text-xs">
                      {run.executionDate
                        ? format(new Date(run.executionDate), 'MMM d, HH:mm')
                        : '—'}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <span className="text-violet-600 dark:text-violet-400 font-medium text-xs inline-flex items-center gap-1">
                        Inspect <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6">
            <EmptyState
              icon={PlaySquare}
              title="No pipeline runs recorded yet"
              description="Create your first pipeline execution record to populate dashboard statistics, stage analytics, and trends."
              action={
                <Button variant="primary" size="sm" icon={Plus} onClick={() => navigate('/runs?new=1')}>
                  Record Pipeline Run
                </Button>
              }
            />
          </div>
        )}
        </Card>
      </div>
    </div>
  );
}

function MetricCard({ title, value, icon: Icon, iconColor, subtext, subtextTone = 'neutral' }) {
  const toneClass =
    subtextTone === 'positive'
      ? 'text-emerald-600 dark:text-emerald-400'
      : subtextTone === 'warning'
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-slate-500 dark:text-slate-400';

  return (
    <Card hover>
      <CardContent className="p-4.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {title}
            </p>
            <h4 className="text-2xl font-bold text-slate-900 dark:text-white mt-1.5 tracking-tight">
              {value}
            </h4>
          </div>
          <div className={cn('p-2 rounded-xl shrink-0', iconColor)}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
        <p className={cn('text-[11px] font-medium mt-3 truncate', toneClass)}>{subtext}</p>
      </CardContent>
    </Card>
  );
}
