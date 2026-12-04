import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { pipelineService } from '../services/pipelineService';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';
import { ShieldCheck, Target, ShieldAlert, AlertCircle, RefreshCw } from 'lucide-react';

export default function MutationTesting() {
  const [mutations, setMutations] = useState([]);
  const [stats, setStats] = useState({
    total_mutations: 0,
    valid_mutations: 0,
    killed_mutations: 0,
    survived_mutations: 0,
    timeout_mutations: 0,
    mutation_score: 0,
    vulnerable_file: null,
    vulnerable_file_survived_count: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMutations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mutationsData, statsData] = await Promise.all([
        pipelineService.getMutationTests(),
        pipelineService.getMutationStats(),
      ]);
      setMutations(mutationsData);
      setStats(statsData);
    } catch (err) {
      setError(err.message || 'Failed to load mutation testing results.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMutations();
  }, [loadMutations]);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600"></div></div>;
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-red-700">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-semibold">Unable to load mutation testing data</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadMutations}>
          Retry
        </Button>
      </div>
    );
  }

  const total = stats.total_mutations || 0;
  const killed = stats.killed_mutations || 0;
  const survived = stats.survived_mutations || 0;
  const timeout = stats.timeout_mutations || 0;
  const score = Math.round(stats.mutation_score || 0);

  const pieData = [
    { name: 'Killed', value: killed, color: '#22c55e' },
    { name: 'Survived', value: survived, color: '#ef4444' },
    { name: 'Timeout', value: timeout, color: '#f59e0b' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Mutation Testing Analytics</h2>
          <p className="text-sm text-slate-500">Evaluate test suite quality by injecting artificial faults.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Mutation Score</p>
              <h4 className="text-3xl font-bold text-slate-800 mt-1">{score}%</h4>
            </div>
            <div className="p-3 bg-violet-100 rounded-full text-violet-600">
              <Target className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Total Mutations</p>
            <h4 className="text-2xl font-bold text-slate-800 mt-1">{total}</h4>
          </CardContent>
        </Card>
        <Card className="border-green-200">
          <CardContent className="p-5">
            <p className="text-sm font-medium text-green-600">Killed (Tests Passed)</p>
            <h4 className="text-2xl font-bold text-green-700 mt-1">{killed}</h4>
          </CardContent>
        </Card>
        <Card className="border-red-200">
          <CardContent className="p-5">
            <p className="text-sm font-medium text-red-600">Survived (Tests Failed to Catch)</p>
            <h4 className="text-2xl font-bold text-red-700 mt-1">{survived}</h4>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader title="Mutation Results Summary" />
          <CardContent className="h-64 flex items-center justify-center">
            {total > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-sm text-slate-500">No mutation results recorded yet.</div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Test Quality Insights" subtitle="Areas needing better test coverage" />
          <CardContent className="space-y-4">
            {stats.vulnerable_file ? (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <h4 className="font-semibold text-red-800 mb-2 flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5" /> Vulnerable Component Identified: {stats.vulnerable_file}
                </h4>
                <p className="text-sm text-red-700 leading-relaxed mb-3">
                  {stats.vulnerable_file_survived_count} mutation(s) survived in <strong>{stats.vulnerable_file}</strong> without causing existing test assertions to fail.
                </p>
                <div className="text-xs font-medium text-red-800 bg-white/50 inline-block px-3 py-1 rounded">
                  Recommendation: Strengthen unit test assertions and edge-case checks for {stats.vulnerable_file}.
                </div>
              </div>
            ) : (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <h4 className="font-semibold text-green-800 mb-1 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5" /> No Survived Mutations
                </h4>
                <p className="text-sm text-green-700">
                  All recorded mutations were either killed by the test suite or timed out.
                </p>
              </div>
            )}
            
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <h4 className="font-semibold text-blue-800 mb-1 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5" /> Mutation Score Formula
              </h4>
              <p className="text-sm text-blue-700">
                Mutation score is computed by the backend as <code className="bg-white px-1 py-0.5 rounded text-xs">killed / (killed + survived)</code> ({killed} killed out of {stats.valid_mutations} valid mutations; {timeout} timeout tracked separately).
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader title="Detailed Mutation Log" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-y border-slate-200">
              <tr>
                <th className="px-6 py-3">ID</th>
                <th className="px-6 py-3">File</th>
                <th className="px-6 py-3">Mutated Expression</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Related Test</th>
                <th className="px-6 py-3">Duration</th>
              </tr>
            </thead>
            <tbody>
              {mutations.map((mut) => (
                <tr key={mut.id} className="bg-white border-b border-slate-100 hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-medium text-slate-900">{mut.id}</td>
                  <td className="px-6 py-4 font-mono text-xs">{mut.file}</td>
                  <td className="px-6 py-4">
                    <code className="bg-slate-100 px-2 py-1 rounded text-xs text-slate-800 border border-slate-200">
                      {mut.expression}
                    </code>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant={mut.result === 'Killed' ? 'success' : mut.result === 'Survived' ? 'error' : 'warning'}>
                      {mut.result}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-slate-600">{mut.test}</td>
                  <td className="px-6 py-4 text-slate-500">{mut.duration}s</td>
                </tr>
              ))}
              {mutations.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-slate-500">
                    No mutation testing records found.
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
