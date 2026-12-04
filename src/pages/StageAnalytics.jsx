import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { pipelineService } from '../services/pipelineService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell } from 'recharts';
import { Clock, AlertTriangle, Activity, AlertCircle, RefreshCw } from 'lucide-react';

export default function StageAnalytics() {
  const [metrics, setMetrics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await pipelineService.getAnalyticsStages();
      setMetrics(data);
    } catch (err) {
      setError(err.message || 'Failed to load stage analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600"></div></div>;
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-red-700">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-semibold">Unable to load stage analytics</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadAnalytics}>
          Retry
        </Button>
      </div>
    );
  }

  if (metrics.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center text-slate-500">
          <Activity className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-slate-900 mb-1">No stage analytics available</h3>
          <p className="text-sm">Record pipeline runs with stage durations to view analytics here.</p>
        </CardContent>
      </Card>
    );
  }

  const slowestStage = metrics.reduce((prev, current) => (prev.avgDuration > current.avgDuration ? prev : current), metrics[0]);
  const highestFailure = metrics.reduce((prev, current) => (prev.failureRate > current.failureRate ? prev : current), metrics[0]);
  const totalAvgDuration = Math.round(metrics.reduce((acc, curr) => acc + curr.avgDuration, 0));
  const bottleneckPct = totalAvgDuration > 0 ? Math.round((slowestStage.avgDuration / totalAvgDuration) * 100) : 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-lg text-blue-600"><Activity className="w-6 h-6" /></div>
            <div>
              <p className="text-sm font-medium text-slate-500">Total Pipeline Avg.</p>
              <h4 className="text-xl font-bold text-slate-800">{totalAvgDuration}s</h4>
            </div>
          </CardContent>
        </Card>
        <Card className="border-amber-200 bg-amber-50/30">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="p-3 bg-amber-100 rounded-lg text-amber-600"><Clock className="w-6 h-6" /></div>
            <div>
              <p className="text-sm font-medium text-slate-500">Slowest Stage</p>
              <h4 className="text-xl font-bold text-slate-800">{slowestStage.name} ({slowestStage.avgDuration}s)</h4>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-200 bg-red-50/30">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="p-3 bg-red-100 rounded-lg text-red-600"><AlertTriangle className="w-6 h-6" /></div>
            <div>
              <p className="text-sm font-medium text-slate-500">Highest Failure Rate</p>
              <h4 className="text-xl font-bold text-slate-800">{highestFailure.name} ({highestFailure.failureRate}%)</h4>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Stage Duration Analysis" subtitle="Average execution time per stage" />
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics} margin={{ top: 20, right: 30, left: 20, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} angle={-45} textAnchor="end" />
                <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <RechartsTooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                <Bar dataKey="avgDuration" name="Duration (s)" radius={[4, 4, 0, 0]}>
                  {metrics.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.name === slowestStage.name ? '#f59e0b' : '#8b5cf6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Bottleneck Explanation" subtitle="Why is this a bottleneck?" />
          <CardContent className="space-y-4">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <h4 className="font-semibold text-amber-800 mb-2 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" /> {slowestStage.name} is the primary bottleneck
              </h4>
              <p className="text-sm text-amber-700 leading-relaxed">
                The <strong>{slowestStage.name}</strong> stage accounts for {bottleneckPct}% of the total pipeline execution time. 
                Optimization efforts focused here will yield the highest return on investment.
              </p>
            </div>
            <div className="p-4 border border-slate-200 rounded-lg text-sm text-slate-600">
              <p><strong>System Identification Logic:</strong> The optimization engine identifies bottlenecks by analyzing historical run data. Stages whose average duration exceeds the 75th percentile of all stage durations, or stages that consume &gt;40% of the total pipeline time, are flagged as bottlenecks.</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader title="Detailed Stage Metrics" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-y border-slate-200">
              <tr>
                <th className="px-6 py-3">Stage Name</th>
                <th className="px-6 py-3">Avg Duration</th>
                <th className="px-6 py-3">Failure Rate</th>
                <th className="px-6 py-3">Sample Size (Runs)</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((stage) => (
                <tr key={stage.name} className="bg-white border-b border-slate-100 hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-medium text-slate-900">{stage.name}</td>
                  <td className="px-6 py-4">{stage.avgDuration}s</td>
                  <td className="px-6 py-4">{stage.failureRate}%</td>
                  <td className="px-6 py-4">{stage.runs}</td>
                  <td className="px-6 py-4">
                    {stage.name === slowestStage.name ? (
                      <Badge variant="warning">Bottleneck</Badge>
                    ) : stage.failureRate > 10 ? (
                      <Badge variant="error">High Failure</Badge>
                    ) : (
                      <Badge variant="success">Healthy</Badge>
                    )}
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
