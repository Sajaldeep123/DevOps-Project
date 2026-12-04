import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { pipelineService } from '../services/pipelineService';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';
import { ShieldCheck, Target, Bug, ShieldAlert, CheckCircle, Clock } from 'lucide-react';

export default function MutationTesting() {
  const [mutations, setMutations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    pipelineService.getMutationTests().then(data => {
      setMutations(data);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600"></div></div>;
  }

  const total = mutations.length;
  const killed = mutations.filter(m => m.result === 'Killed').length;
  const survived = mutations.filter(m => m.result === 'Survived').length;
  const timeout = mutations.filter(m => m.result === 'Timeout').length;
  const score = Math.round(((killed + timeout) / total) * 100);

  const pieData = [
    { name: 'Killed', value: killed, color: '#22c55e' },
    { name: 'Survived', value: survived, color: '#ef4444' },
    { name: 'Timeout', value: timeout, color: '#f59e0b' }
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
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Test Quality Insights" subtitle="Areas needing better test coverage" />
          <CardContent className="space-y-4">
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <h4 className="font-semibold text-red-800 mb-2 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5" /> Vulnerable Component Identified: auth.js
              </h4>
              <p className="text-sm text-red-700 leading-relaxed mb-3">
                Multiple mutations survived in <strong>auth.js</strong>. Specifically, changing equality operators (e.g., <code className="bg-white px-1 py-0.5 rounded text-xs">==</code> to <code className="bg-white px-1 py-0.5 rounded text-xs">===</code>) did not cause any tests to fail.
              </p>
              <div className="text-xs font-medium text-red-800 bg-white/50 inline-block px-3 py-1 rounded">
                Recommendation: Add strict type checking assertions to auth test suites.
              </div>
            </div>
            
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <h4 className="font-semibold text-blue-800 mb-1 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5" /> Note on Sample Data
              </h4>
              <p className="text-sm text-blue-700">
                The findings displayed here are illustrative sample data for demonstration purposes. Real mutation testing results require integration with tools like Stryker Mutator in the CI pipeline.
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
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
