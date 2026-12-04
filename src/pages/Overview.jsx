import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { pipelineService } from '../services/pipelineService';
import { Activity, CheckCircle, Clock, XCircle, ArrowRight, Zap } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { cn } from '../utils/utils';

export default function Overview() {
  const [runs, setRuns] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [stageMetrics, setStageMetrics] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      pipelineService.getRuns(),
      pipelineService.getTrendData(),
      pipelineService.getStageMetrics(),
      pipelineService.getRecommendations()
    ]).then(([runsData, trend, metrics, recs]) => {
      setRuns(runsData);
      setTrendData(trend);
      setStageMetrics(metrics);
      setRecommendations(recs.filter(r => !r.reviewed).slice(0, 2));
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600"></div></div>;
  }

  const successRuns = runs.filter(r => r.status === 'success').length;
  const failedRuns = runs.filter(r => r.status === 'failed').length;
  const avgDuration = Math.round(runs.reduce((acc, curr) => acc + curr.duration, 0) / runs.length);
  const successRate = Math.round((successRuns / runs.length) * 100);

  const statusData = [
    { name: 'Success', value: successRuns, color: '#22c55e' },
    { name: 'Failed', value: failedRuns, color: '#ef4444' },
    { name: 'Cancelled', value: runs.length - successRuns - failedRuns, color: '#94a3b8' }
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard title="Total Pipeline Runs" value={runs.length} icon={Activity} trend="+12% from last week" />
        <MetricCard title="Success Rate" value={`${successRate}%`} icon={CheckCircle} trend="+2.4% from last week" trendPositive />
        <MetricCard title="Avg. Duration" value={`${avgDuration}s`} icon={Clock} trend="-15s from last week" trendPositive />
        <MetricCard title="Failed Runs" value={failedRuns} icon={XCircle} trend="-3 from last week" trendPositive />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pipeline Duration Chart */}
        <Card className="lg:col-span-2">
          <CardHeader title="Pipeline Duration Trends" subtitle="Baseline vs Optimized execution times" />
          <CardContent className="h-80">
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
          </CardContent>
        </Card>

        {/* Status Breakdown */}
        <Card>
          <CardHeader title="Pipeline Status" subtitle="Overall execution success rate" />
          <CardContent className="h-80 flex flex-col items-center justify-center">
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
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Stage Performance */}
        <Card className="lg:col-span-2">
          <CardHeader title="Average Stage Duration" subtitle="Time spent in each pipeline stage" />
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageMetrics} margin={{ top: 20, right: 30, left: 20, bottom: 5 }} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" stroke="#64748b" fontSize={12} />
                <YAxis dataKey="name" type="category" width={120} stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <RechartsTooltip cursor={{fill: '#f8fafc'}} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="avgDuration" name="Duration (s)" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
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
                  <Badge variant="warning">{rec.priority}</Badge>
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
              {runs.slice(0, 5).map((run) => (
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
  };
  const config = map[status] || map.neutral;
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
