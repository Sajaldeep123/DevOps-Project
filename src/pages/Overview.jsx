import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { pipelineService } from '../services/pipelineService';
import { Activity, CheckCircle, Clock, XCircle, ArrowRight, Zap, AlertCircle, RefreshCw } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { cn } from '../utils/utils';

export default function Overview() {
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsData, trend, metrics, recent, recs] = await Promise.all([
        pipelineService.getDashboardStats(),
        pipelineService.getTrendData(),
        pipelineService.getStageMetrics(),
        pipelineService.getRecentRuns(5),
        pipelineService.getRecommendations(),
      ]);
      setStats(statsData);
      setTrendData(trend);
      setStageMetrics(metrics);
      setRecentRuns(recent);
      setRecommendations(recs.filter(r => !r.reviewed).slice(0, 2));
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data from backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600"></div></div>;
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-red-700">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-semibold">Unable to load dashboard</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadDashboard}>
          Retry
        </Button>
      </div>
    );
  }

  const statusData = [
    { name: 'Success', value: stats.success_runs || 0, color: '#22c55e' },
    { name: 'Failed', value: stats.failed_runs || 0, color: '#ef4444' },
    { name: 'Cancelled', value: stats.cancelled_runs || 0, color: '#94a3b8' },
  ];
  if ((stats.running_runs || 0) > 0) {
    statusData.push({ name: 'Running', value: stats.running_runs, color: '#3b82f6' });
  }

  const hasStatusData = statusData.some(item => item.value > 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard title="Total Pipeline Runs" value={stats.total_runs} icon={Activity} trend={`${stats.completed_runs} completed runs`} />
        <MetricCard title="Success Rate" value={`${Math.round(stats.success_rate)}%`} icon={CheckCircle} trend={`${stats.success_runs} successful runs`} trendPositive={stats.success_rate >= 70} />
        <MetricCard title="Avg. Duration" value={`${Math.round(stats.avg_duration)}s`} icon={Clock} trend="Across stored pipeline runs" trendPositive />
        <MetricCard title="Failed Runs" value={stats.failed_runs} icon={XCircle} trend={`${stats.cancelled_runs} cancelled runs`} trendPositive={stats.failed_runs === 0} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pipeline Duration Chart */}
        <Card className="lg:col-span-2">
          <CardHeader title="Pipeline Duration Trends" subtitle="Baseline vs Optimized execution times" />
          <CardContent className="h-80">
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={12} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                  <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  <Legend />
                  <Line type="monotone" dataKey="baseline" name="Baseline (s)" stroke="#94a3b8" strokeWidth={2} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="optimized" name="Optimized (s)" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-sm text-slate-500">
                No trend data available yet.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Status Breakdown */}
        <Card>
          <CardHeader title="Pipeline Status" subtitle="Overall execution success rate" />
          <CardContent className="h-80 flex flex-col items-center justify-center">
            {hasStatusData ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-sm text-slate-500">No pipeline runs recorded yet.</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Stage Performance */}
        <Card className="lg:col-span-2">
          <CardHeader title="Average Stage Duration" subtitle="Time spent in each pipeline stage" />
          <CardContent className="h-80">
            {stageMetrics.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stageMetrics} margin={{ top: 20, right: 30, left: 20, bottom: 5 }} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis type="number" stroke="#64748b" fontSize={12} />
                  <YAxis dataKey="name" type="category" width={120} stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                  <RechartsTooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                  <Bar dataKey="avgDuration" name="Duration (s)" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-sm text-slate-500">
                No stage metrics available yet.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Recommendations */}
        <Card>
          <CardHeader 
            title="Top Insights" 
            subtitle="AI-driven optimization recommendations" 
            action={<Button variant="ghost" size="sm" onClick={() => navigate('/optimization')}>View All</Button>} 
          />
          <CardContent className="space-y-4">
            {recommendations.map(rec => (
              <div key={rec.id} className="p-4 rounded-lg border border-violet-100 bg-violet-50/50">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-medium text-slate-800 text-sm">{rec.title}</h4>
                  <Badge variant={rec.priority === 'Critical' ? 'error' : 'warning'}>{rec.priority}</Badge>
                </div>
                <p className="text-xs text-slate-600 mb-3">{rec.problem}</p>
                <div className="flex items-center text-xs font-medium text-violet-700">
                  <Zap className="w-3 h-3 mr-1" />
                  Expected Benefit: {rec.benefit}
                </div>
              </div>
            ))}
            {recommendations.length === 0 && (
              <div className="text-center py-8 text-slate-500 text-sm">No new recommendations!</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Runs Table */}
      <Card>
        <CardHeader 
          title="Recent Pipeline Runs" 
          action={<Button variant="secondary" size="sm" onClick={() => navigate('/runs')}>View All</Button>}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-y border-slate-200">
              <tr>
                <th className="px-6 py-3">Run ID</th>
                <th className="px-6 py-3">Workflow</th>
                <th className="px-6 py-3">Branch</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Duration</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {recentRuns.map((run) => (
                <tr key={run.id} className="bg-white border-b border-slate-100 hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-medium text-slate-900">{run.id}</td>
                  <td className="px-6 py-4">{run.workflowName}</td>
                  <td className="px-6 py-4 flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{run.commitSha}</span>
                    {run.branch}
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={run.status} />
                  </td>
                  <td className="px-6 py-4">{run.duration}s</td>
                  <td className="px-6 py-4 text-slate-500">{format(new Date(run.executionDate), 'MMM d, HH:mm')}</td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => navigate(`/runs?id=${run.id}`)}
                      className="text-violet-600 hover:text-violet-800 font-medium text-xs flex items-center gap-1 justify-end"
                    >
                      View <ArrowRight className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
              {recentRuns.length === 0 && (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-slate-500">
                    No pipeline runs found in database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function MetricCard({ title, value, icon: Icon, trend, trendPositive }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-sm font-medium text-slate-500">{title}</p>
            <h4 className="text-2xl font-bold text-slate-800 mt-2">{value}</h4>
          </div>
          <div className="p-2 bg-violet-100 rounded-lg">
            <Icon className="w-5 h-5 text-violet-600" />
          </div>
        </div>
        <div className="mt-4">
          <span className={cn("text-xs font-medium", trendPositive ? "text-green-600" : "text-amber-600")}>
            {trend}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function StatusBadge({ status }) {
  const map = {
    success: { variant: 'success', label: 'Success' },
    failed: { variant: 'error', label: 'Failed' },
    cancelled: { variant: 'neutral', label: 'Cancelled' },
    running: { variant: 'info', label: 'Running' },
    skipped: { variant: 'neutral', label: 'Skipped' },
  };
  const config = map[status] || { variant: 'neutral', label: status || 'Unknown' };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
