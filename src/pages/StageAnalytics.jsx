import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { DashboardSkeleton } from '../components/common/Skeleton';
import { EmptyState, ErrorBanner } from '../components/common/EmptyState';
import { pipelineService } from '../services/pipelineService';
import { useTheme } from '../context/hooks';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Clock, AlertTriangle, Activity, RefreshCw, PlaySquare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function StageAnalytics() {
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async () => {
    try {
      const [stagesData, overviewData] = await Promise.all([
        pipelineService.getAnalyticsStages(),
        pipelineService.getAnalyticsOverview(),
      ]);
      setMetrics(stagesData);
      setOverview(overviewData);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load stage analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      pipelineService.getAnalyticsStages(),
      pipelineService.getAnalyticsOverview(),
    ])
      .then(([stagesData, overviewData]) => {
        if (!cancelled) {
          setMetrics(stagesData);
          setOverview(overviewData);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Failed to load stage analytics.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <ErrorBanner
        title="Unable to load stage analytics"
        message={error}
        onRetry={() => {
          setLoading(true);
          fetchAnalytics();
        }}
      />
    );
  }

  if (metrics.length === 0) {
    return (
      <EmptyState
        icon={Activity}
        title="No stage analytics available"
        description="Record pipeline runs with stage durations in Pipeline Runs to inspect bottlenecks and failure rates."
        action={
          <Button variant="primary" size="sm" icon={PlaySquare} onClick={() => navigate('/runs?new=1')}>
            Record Pipeline Run
          </Button>
        }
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
  };

  const slowestStage = overview?.slowest_stage
    ? {
        name: overview.slowest_stage.stage_name,
        avgDuration: overview.slowest_stage.avg_duration,
      }
    : metrics.reduce((prev, curr) => (prev.avgDuration > curr.avgDuration ? prev : curr), metrics[0]);

  const highestFailure = overview?.highest_failure_stage
    ? {
        name: overview.highest_failure_stage.stage_name,
        failureRate: overview.highest_failure_stage.failure_rate,
      }
    : metrics.reduce((prev, curr) => (prev.failureRate > curr.failureRate ? prev : curr), metrics[0]);

  const totalAvgDuration = Math.round(
    overview?.total_stage_avg_duration ??
      metrics.reduce((acc, curr) => acc + curr.avgDuration, 0)
  );
  const bottleneckPct =
    totalAvgDuration > 0 ? Math.round((slowestStage.avgDuration / totalAvgDuration) * 100) : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Stage Performance & Bottlenecks
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Stage-level durations and failure rates computed from stored pipeline executions.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          onClick={() => {
            setLoading(true);
            fetchAnalytics();
          }}
        >
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card hover>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="p-3 bg-sky-50 dark:bg-sky-950/60 rounded-xl text-sky-600 dark:text-sky-400">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Combined Stage Avg.
              </p>
              <h4 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                {totalAvgDuration}s
              </h4>
            </div>
          </CardContent>
        </Card>

        <Card hover className="border-amber-200/80 dark:border-amber-800/50">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="p-3 bg-amber-50 dark:bg-amber-950/60 rounded-xl text-amber-600 dark:text-amber-400">
              <Clock className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Primary Bottleneck
              </p>
              <h4 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                {slowestStage.name} ({slowestStage.avgDuration}s)
              </h4>
            </div>
          </CardContent>
        </Card>

        <Card hover className="border-rose-200/80 dark:border-rose-800/50">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="p-3 bg-rose-50 dark:bg-rose-950/60 rounded-xl text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Highest Failure Rate
              </p>
              <h4 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                {highestFailure.name} ({highestFailure.failureRate}%)
              </h4>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Stage Duration Analysis" subtitle="Average execution time per stage (seconds)" />
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={metrics} margin={{ top: 16, right: 20, left: 0, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="name"
                  stroke={axisColor}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  angle={-25}
                  textAnchor="end"
                />
                <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} unit="s" />
                <RechartsTooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: isDark ? '#1e293b' : '#f8fafc' }}
                />
                <Bar dataKey="avgDuration" name="Avg Duration (s)" radius={[6, 6, 0, 0]}>
                  {metrics.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.status === 'Bottleneck' ? '#f59e0b' : '#8b5cf6'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Bottleneck Diagnostics" subtitle="Backend classification & failure breakdown" />
          <CardContent className="space-y-4">
            <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl">
              <h4 className="font-semibold text-amber-900 dark:text-amber-300 mb-1.5 flex items-center gap-2 text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" /> {slowestStage.name} accounts for {bottleneckPct}% of total stage time
              </h4>
              <p className="text-sm text-amber-800 dark:text-amber-200/90 leading-relaxed">
                Targeted optimizations on <strong>{slowestStage.name}</strong> (averaging{' '}
                <strong>{slowestStage.avgDuration}s</strong>) will yield the largest total duration reduction.
              </p>
            </div>

            <div className="p-4 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-600 dark:text-slate-300 space-y-2 bg-slate-50/50 dark:bg-slate-800/30">
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                Backend Classification Logic
              </p>
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                <li>
                  <strong>Bottleneck:</strong> Assigned to the stage with the highest average duration across stored runs.
                </li>
                <li>
                  <strong>High Failure:</strong> Assigned to any other stage whose failure rate exceeds 10%.
                </li>
                <li>
                  <strong>Healthy:</strong> Assigned when average duration is below the peak bottleneck and failure rate is at or below 10%.
                </li>
              </ul>
            </div>

            <div className="flex justify-end">
              <Button variant="primary" size="sm" onClick={() => navigate('/optimization')}>
                Generate Recommendations
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader title="Detailed Stage Metrics" subtitle="Aggregated across all recorded pipeline stages" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 dark:text-slate-400 uppercase bg-slate-50/80 dark:bg-slate-800/50 border-y border-slate-200/80 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Stage Name</th>
                <th className="px-6 py-3.5 font-semibold">Avg Duration</th>
                <th className="px-6 py-3.5 font-semibold">Failure Rate</th>
                <th className="px-6 py-3.5 font-semibold">Recorded Runs</th>
                <th className="px-6 py-3.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {metrics.map((stage) => (
                <tr
                  key={stage.name}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-6 py-4 font-medium text-slate-900 dark:text-slate-100">
                    {stage.name}
                  </td>
                  <td className="px-6 py-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {stage.avgDuration}s
                  </td>
                  <td className="px-6 py-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                    {stage.failureRate}%
                  </td>
                  <td className="px-6 py-4 text-slate-600 dark:text-slate-400">{stage.runs}</td>
                  <td className="px-6 py-4">
                    <Badge
                      variant={
                        stage.status === 'Bottleneck'
                          ? 'warning'
                          : stage.status === 'High Failure'
                          ? 'error'
                          : 'success'
                      }
                      dot
                    >
                      {stage.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
