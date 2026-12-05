import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/Modal';
import { pipelineService } from '../services/pipelineService';
import { useTheme, useToast } from '../context/hooks';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Calculator, ArrowDownRight, Info, History, Trash2, Sparkles } from 'lucide-react';
import { format } from 'date-fns';

export default function PerformanceComparison() {
  const { resolvedTheme } = useTheme();
  const { toast } = useToast();

  const [stageName, setStageName] = useState('Total Pipeline');
  const [baseline, setBaseline] = useState('');
  const [optimized, setOptimized] = useState('');
  const [currentPipelineAvg, setCurrentPipelineAvg] = useState(null);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [calculating, setCalculating] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchComparisonContext = useCallback(async () => {
    try {
      const [items, overview] = await Promise.all([
        pipelineService.getComparisonHistory(15),
        pipelineService.getAnalyticsOverview(),
      ]);
      setHistory(items);
      if (overview?.avg_duration > 0) {
        setCurrentPipelineAvg(overview.avg_duration);
      }
    } catch {
      // Non-fatal if history fetch fails
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      pipelineService.getComparisonHistory(15),
      pipelineService.getAnalyticsOverview(),
    ])
      .then(([items, overview]) => {
        if (cancelled) return;
        setHistory(items);
        if (overview?.avg_duration > 0) {
          setCurrentPipelineAvg(overview.avg_duration);
        }
      })
      .catch(() => {
        // Non-fatal if history fetch fails
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const calculateImprovement = async (e) => {
    e.preventDefault();
    setError('');
    const baseVal = parseFloat(baseline);
    const optVal = parseFloat(optimized);

    if (isNaN(baseVal) || baseVal <= 0) {
      setError('Baseline duration must be a valid number greater than zero.');
      return;
    }
    if (isNaN(optVal) || optVal < 0) {
      setError('Optimized duration must be zero or greater.');
      return;
    }

    setCalculating(true);
    try {
      const res = await pipelineService.calculateComparison({
        stage_name: stageName.trim() || 'Total Pipeline',
        baseline_duration: baseVal,
        optimized_duration: optVal,
      });

      const chartData =
        res.stage_breakdown && res.stage_breakdown.length > 0
          ? res.stage_breakdown.map((s) => ({
              name: s.name,
              Baseline: s.baseline,
              Optimized: s.optimized,
            }))
          : [{ name: stageName.trim() || 'Total Pipeline', Baseline: baseVal, Optimized: optVal }];

      setResult({
        saved: Number(res.time_saved).toFixed(1),
        percentage: Number(res.improvement_percentage).toFixed(1),
        data: chartData,
      });
      toast.success('Comparison calculated and saved to backend history.', 'Saved');
      fetchComparisonContext();
    } catch (err) {
      setError(err.message || 'Failed to calculate comparison via backend.');
      toast.error(err.message || 'Calculation failed.');
    } finally {
      setCalculating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await pipelineService.deleteComparison(deleteTarget.id);
      setHistory((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast.success('Comparison record removed.', 'Deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete comparison record.');
    } finally {
      setDeleting(false);
    }
  };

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

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
          Performance Comparison
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Calculate time saved and percentage improvement using backend stage proportions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader title="Comparison Calculator" icon={Calculator} />
          <CardContent>
            <form onSubmit={calculateImprovement} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Scope / Stage Label
                </label>
                <input
                  type="text"
                  value={stageName}
                  onChange={(e) => setStageName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  placeholder="Total Pipeline"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Baseline Duration (s) *
                  </label>
                  {currentPipelineAvg !== null && (
                    <button
                      type="button"
                      onClick={() => setBaseline(String(Math.round(currentPipelineAvg)))}
                      className="text-[11px] font-medium text-violet-600 dark:text-violet-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" /> Use DB avg ({Math.round(currentPipelineAvg)}s)
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  required
                  value={baseline}
                  onChange={(e) => setBaseline(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  placeholder="Enter baseline seconds"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Optimized Duration (s) *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={optimized}
                  onChange={(e) => setOptimized(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  placeholder="Enter optimized seconds"
                />
              </div>

              {error && (
                <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 p-2.5 rounded-xl">
                  {error}
                </p>
              )}

              <Button type="submit" className="w-full" loading={calculating}>
                {calculating ? 'Calculating...' : 'Calculate & Save'}
              </Button>

              <div className="p-3 bg-sky-50 dark:bg-sky-950/30 text-sky-800 dark:text-sky-200 rounded-xl text-xs border border-sky-200 dark:border-sky-800/50 flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <p>
                  Calculations are executed by the backend and persisted to history with proportional stage breakdowns from stored runs.
                </p>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 flex flex-col">
          <CardHeader title="Improvement Results" subtitle="Stage-by-stage duration projection" />
          <CardContent className="flex-1 flex flex-col justify-center">
            {result ? (
              <div className="space-y-6 animate-fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-center">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Absolute Time Saved
                    </p>
                    <h4 className="text-3xl font-bold text-slate-900 dark:text-white">
                      {result.saved}s
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      per pipeline execution
                    </p>
                  </div>
                  <div className="p-5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl text-center">
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300 mb-1">
                      Performance Improvement
                    </p>
                    <h4 className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <ArrowDownRight className="w-7 h-7 mr-1" />
                      {result.percentage}%
                    </h4>
                    <p className="text-xs text-emerald-700/80 dark:text-emerald-300/80 mt-1">
                      faster execution time
                    </p>
                  </div>
                </div>

                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={result.data}
                      margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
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
                      <RechartsTooltip
                        contentStyle={tooltipStyle}
                        cursor={{ fill: isDark ? '#1e293b' : '#f8fafc' }}
                      />
                      <Legend />
                      <Bar dataKey="Baseline" fill="#94a3b8" radius={[0, 4, 4, 0]} barSize={18} />
                      <Bar dataKey="Optimized" fill="#8b5cf6" radius={[0, 4, 4, 0]} barSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-400 dark:text-slate-500">
                <Calculator className="w-14 h-14 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  Enter baseline and optimized durations to calculate savings
                </p>
                <p className="text-xs mt-1">
                  Results will be plotted here and archived in your comparison history below.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Comparison History"
          subtitle="Saved baseline vs. optimized calculations"
          icon={History}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 dark:text-slate-400 uppercase bg-slate-50/80 dark:bg-slate-800/50 border-y border-slate-200/80 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Scope</th>
                <th className="px-6 py-3.5 font-semibold">Baseline</th>
                <th className="px-6 py-3.5 font-semibold">Optimized</th>
                <th className="px-6 py-3.5 font-semibold">Time Saved</th>
                <th className="px-6 py-3.5 font-semibold">Improvement</th>
                <th className="px-6 py-3.5 font-semibold">Saved At</th>
                <th className="px-6 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {!loadingHistory &&
                history.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-6 py-4 font-medium text-slate-900 dark:text-slate-100">
                      {item.stage_name}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {item.baseline_duration}s
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {item.optimized_duration}s
                    </td>
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.time_saved}s
                    </td>
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {item.improvement_percentage}%
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
                      {item.created_at
                        ? format(new Date(item.created_at), 'MMM d, yyyy HH:mm')
                        : '—'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        title="Delete comparison"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              {!loadingHistory && history.length === 0 && (
                <tr>
                  <td colSpan="7" className="px-6 py-10 text-center text-slate-500 dark:text-slate-400">
                    No comparison history saved yet.
                  </td>
                </tr>
              )}
              {loadingHistory && (
                <tr>
                  <td colSpan="7" className="px-6 py-10 text-center text-slate-400">
                    Loading comparison history...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Comparison Record"
        message={`Delete comparison "${deleteTarget?.stage_name}" (${deleteTarget?.baseline_duration}s → ${deleteTarget?.optimized_duration}s)?`}
      />
    </div>
  );
}
