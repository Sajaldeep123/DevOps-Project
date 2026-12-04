import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { pipelineService } from '../services/pipelineService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts';
import { Calculator, ArrowDownRight, Info, History } from 'lucide-react';
import { format } from 'date-fns';

export default function PerformanceComparison() {
  const [baseline, setBaseline] = useState('420');
  const [optimized, setOptimized] = useState('280');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [calculating, setCalculating] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const items = await pipelineService.getComparisonHistory(10);
      setHistory(items);
    } catch {
      // Non-fatal if history endpoint is temporarily unreachable; main calculator shows error on submit
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const calculateImprovement = async () => {
    setError('');
    const baseVal = parseFloat(baseline);
    const optVal = parseFloat(optimized);

    if (isNaN(baseVal) || baseVal <= 0) {
      setError('Baseline duration must be a valid number greater than zero.');
      return;
    }
    if (isNaN(optVal) || optVal < 0) {
      setError('Optimized duration must be a valid number zero or greater.');
      return;
    }

    setCalculating(true);
    try {
      const res = await pipelineService.calculateComparison({
        stage_name: 'Total Pipeline',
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
          : [{ name: 'Total Duration', Baseline: baseVal, Optimized: optVal }];

      setResult({
        saved: Number(res.time_saved).toFixed(1),
        percentage: Number(res.improvement_percentage).toFixed(1),
        data: chartData,
      });
      loadHistory();
    } catch (err) {
      setError(err.message || 'Failed to calculate comparison via backend.');
    } finally {
      setCalculating(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">Performance Comparison</h2>
        <p className="text-sm text-slate-500">Calculate and visualize ROI of pipeline optimizations.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader title="Comparison Calculator" icon={Calculator} />
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Baseline Pipeline Duration (s)</label>
              <input 
                type="number" 
                value={baseline}
                onChange={(e) => setBaseline(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:outline-none transition-shadow"
                placeholder="e.g. 420"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Optimized Pipeline Duration (s)</label>
              <input 
                type="number" 
                value={optimized}
                onChange={(e) => setOptimized(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:outline-none transition-shadow"
                placeholder="e.g. 280"
              />
            </div>
            
            {error && <p className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</p>}
            
            <Button className="w-full mt-2" onClick={calculateImprovement} disabled={calculating}>
              {calculating ? 'Calculating...' : 'Calculate Improvement'}
            </Button>

            <div className="mt-4 p-3 bg-blue-50 text-blue-800 rounded-lg text-xs border border-blue-200 flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <p>Calculations are performed by the backend and saved to comparison history using stored stage proportions.</p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 flex flex-col">
          <CardHeader title="Improvement Results" />
          <CardContent className="flex-1 flex flex-col justify-center">
            {result ? (
              <div className="space-y-8 animate-in fade-in zoom-in-95 duration-300">
                <div className="grid grid-cols-2 gap-6">
                  <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl text-center">
                    <p className="text-sm font-medium text-slate-500 mb-1">Absolute Time Saved</p>
                    <h4 className="text-4xl font-bold text-slate-800">{result.saved}s</h4>
                    <p className="text-xs text-slate-500 mt-2">per pipeline execution</p>
                  </div>
                  <div className="p-6 bg-green-50 border border-green-200 rounded-xl text-center">
                    <p className="text-sm font-medium text-green-700 mb-1">Performance Increase</p>
                    <h4 className="text-4xl font-bold text-green-600 flex items-center justify-center">
                      <ArrowDownRight className="w-8 h-8 mr-1" />
                      {result.percentage}%
                    </h4>
                    <p className="text-xs text-green-700/80 mt-2">faster execution time</p>
                  </div>
                </div>

                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                      <XAxis type="number" stroke="#64748b" fontSize={12} />
                      <YAxis dataKey="name" type="category" width={120} stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                      <RechartsTooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: 'none' }} />
                      <Legend />
                      <Bar dataKey="Baseline" fill="#94a3b8" radius={[0, 4, 4, 0]} barSize={24} />
                      <Bar dataKey="Optimized" fill="#8b5cf6" radius={[0, 4, 4, 0]} barSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-400">
                <Calculator className="w-16 h-16 mx-auto mb-4 text-slate-200" />
                <p>Enter baseline and optimized durations to calculate improvements.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader title="Comparison History" subtitle="Previously saved baseline vs optimized calculations" icon={History} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-y border-slate-200">
              <tr>
                <th className="px-6 py-3">Stage / Scope</th>
                <th className="px-6 py-3">Baseline</th>
                <th className="px-6 py-3">Optimized</th>
                <th className="px-6 py-3">Time Saved</th>
                <th className="px-6 py-3">Improvement</th>
                <th className="px-6 py-3">Saved At</th>
              </tr>
            </thead>
            <tbody>
              {!loadingHistory && history.map((item) => (
                <tr key={item.id} className="bg-white border-b border-slate-100 hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-medium text-slate-900">{item.stage_name}</td>
                  <td className="px-6 py-4">{item.baseline_duration}s</td>
                  <td className="px-6 py-4">{item.optimized_duration}s</td>
                  <td className="px-6 py-4 font-medium text-slate-800">{item.time_saved}s</td>
                  <td className="px-6 py-4 font-medium text-green-600">{item.improvement_percentage}%</td>
                  <td className="px-6 py-4 text-slate-500">
                    {item.created_at ? format(new Date(item.created_at), 'MMM d, yyyy HH:mm') : '-'}
                  </td>
                </tr>
              ))}
              {!loadingHistory && history.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-slate-500">
                    No comparison history saved yet.
                  </td>
                </tr>
              )}
              {loadingHistory && (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-slate-400">
                    Loading comparison history...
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
