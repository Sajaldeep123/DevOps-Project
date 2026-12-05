import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Modal, ConfirmDialog } from '../components/common/Modal';
import { DashboardSkeleton } from '../components/common/Skeleton';
import { EmptyState, ErrorBanner } from '../components/common/EmptyState';
import { pipelineService } from '../services/pipelineService';
import { useTheme, useToast } from '../context/hooks';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';
import {
  ShieldCheck,
  Target,
  ShieldAlert,
  RefreshCw,
  Plus,
  Trash2,
  Search,
  Bug,
} from 'lucide-react';
import { cn } from '../utils/utils';

const EMPTY_MUTATION_FORM = {
  file_name: '',
  mutation_expression: '',
  result: 'killed',
  test_name: '',
  duration: '1.0',
};

export default function MutationTesting() {
  const { resolvedTheme } = useTheme();
  const { toast } = useToast();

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
  const [resultFilter, setResultFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [formState, setFormState] = useState(EMPTY_MUTATION_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchMutations = useCallback(async () => {
    try {
      const [mutationsData, statsData] = await Promise.all([
        pipelineService.getMutationTests(),
        pipelineService.getMutationStats(),
      ]);
      setMutations(mutationsData);
      setStats(statsData);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load mutation testing results.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      pipelineService.getMutationTests(),
      pipelineService.getMutationStats(),
    ])
      .then(([mutationsData, statsData]) => {
        if (!cancelled) {
          setMutations(mutationsData);
          setStats(statsData);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Failed to load mutation testing results.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreateMutation = async (e) => {
    e.preventDefault();
    setFormError('');

    if (
      !formState.file_name.trim() ||
      !formState.mutation_expression.trim() ||
      !formState.test_name.trim()
    ) {
      setFormError('File name, mutation expression, and test name are required.');
      return;
    }

    const duration = parseFloat(formState.duration);
    if (isNaN(duration) || duration < 0) {
      setFormError('Duration must be zero or greater.');
      return;
    }

    setSaving(true);
    try {
      await pipelineService.createMutationTest({
        file_name: formState.file_name.trim(),
        mutation_expression: formState.mutation_expression.trim(),
        result: formState.result,
        test_name: formState.test_name.trim(),
        duration,
      });
      await fetchMutations();
      setCreateOpen(false);
      setFormState(EMPTY_MUTATION_FORM);
      toast.success('Mutation test result saved to backend.', 'Recorded');
    } catch (err) {
      setFormError(err.message || 'Failed to save mutation test.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await pipelineService.deleteMutationTest(deleteTarget.dbId);
      await fetchMutations();
      toast.success('Mutation test record deleted.', 'Deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete mutation test.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <ErrorBanner
        title="Unable to load mutation testing data"
        message={error}
        onRetry={() => {
          setLoading(true);
          fetchMutations();
        }}
      />
    );
  }

  const isDark = resolvedTheme === 'dark';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    color: isDark ? '#f8fafc' : '#0f172a',
    borderRadius: '12px',
    fontSize: '12px',
  };

  const total = stats.total_mutations || 0;
  const killed = stats.killed_mutations || 0;
  const survived = stats.survived_mutations || 0;
  const timeout = stats.timeout_mutations || 0;
  const score = Math.round(stats.mutation_score || 0);

  const pieData = [
    { name: 'Killed', value: killed, color: '#10b981' },
    { name: 'Survived', value: survived, color: '#f43f5e' },
    { name: 'Timeout', value: timeout, color: '#f59e0b' },
  ];

  const filteredMutations = mutations.filter((mut) => {
    const matchesStatus = resultFilter === 'all' || mut.rawResult === resultFilter;
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      mut.file.toLowerCase().includes(term) ||
      mut.expression.toLowerCase().includes(term) ||
      mut.test.toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Mutation Testing Analytics
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Evaluate test suite effectiveness by tracking killed, survived, and timed-out mutants.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => {
              setLoading(true);
              fetchMutations();
            }}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => {
              setFormState(EMPTY_MUTATION_FORM);
              setFormError('');
              setCreateOpen(true);
            }}
          >
            Record Mutant
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <Card hover>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Mutation Score
              </p>
              <h4 className="text-3xl font-bold text-slate-900 dark:text-white mt-1">
                {total > 0 ? `${score}%` : '—'}
              </h4>
            </div>
            <div className="p-3 bg-violet-50 dark:bg-violet-950/60 rounded-2xl text-violet-600 dark:text-violet-400">
              <Target className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card hover>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Mutants
            </p>
            <h4 className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{total}</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {timeout} timeout(s)
            </p>
          </CardContent>
        </Card>

        <Card hover className="border-emerald-200/80 dark:border-emerald-800/50">
          <CardContent className="p-5">
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Killed (Caught by Tests)
            </p>
            <h4 className="text-3xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
              {killed}
            </h4>
          </CardContent>
        </Card>

        <Card hover className="border-rose-200/80 dark:border-rose-800/50">
          <CardContent className="p-5">
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              Survived (Uncaught Faults)
            </p>
            <h4 className="text-3xl font-bold text-rose-700 dark:text-rose-300 mt-1">
              {survived}
            </h4>
          </CardContent>
        </Card>
      </div>

      {/* Charts & Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader title="Mutation Results Summary" />
          <CardContent className="h-64 flex items-center justify-center">
            {total > 0 ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="46%"
                    innerRadius={56}
                    outerRadius={78}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip contentStyle={tooltipStyle} />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-sm text-slate-500 dark:text-slate-400">
                No mutation results recorded yet.
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Test Quality Insights" subtitle="Coverage gaps surfaced by backend stats" />
          <CardContent className="space-y-4">
            {stats.vulnerable_file ? (
              <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 rounded-xl">
                <h4 className="font-semibold text-rose-900 dark:text-rose-300 mb-1.5 flex items-center gap-2 text-sm">
                  <ShieldAlert className="w-4 h-4 shrink-0" /> Most Vulnerable File:{' '}
                  <span className="font-mono">{stats.vulnerable_file}</span>
                </h4>
                <p className="text-sm text-rose-800 dark:text-rose-200/90 leading-relaxed mb-3">
                  <strong>{stats.vulnerable_file_survived_count}</strong> mutation(s) survived in{' '}
                  <strong className="font-mono">{stats.vulnerable_file}</strong> without failing existing test assertions.
                </p>
                <div className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-white/70 dark:bg-slate-900/60 inline-block px-3 py-1.5 rounded-lg border border-rose-200/70 dark:border-rose-800/50">
                  Recommendation: Add boundary & negative-case assertions for {stats.vulnerable_file}.
                </div>
              </div>
            ) : (
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-xl">
                <h4 className="font-semibold text-emerald-900 dark:text-emerald-300 mb-1 flex items-center gap-2 text-sm">
                  <ShieldCheck className="w-4 h-4" />{' '}
                  {total > 0 ? 'No Survived Mutations' : 'Ready for Mutation Audits'}
                </h4>
                <p className="text-sm text-emerald-800 dark:text-emerald-200/90">
                  {total > 0
                    ? 'All recorded mutants were either killed by tests or timed out.'
                    : 'Record mutation test outcomes to measure test suite fault-detection strength.'}
                </p>
              </div>
            )}

            <div className="p-4 bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/50 rounded-xl">
              <h4 className="font-semibold text-sky-900 dark:text-sky-300 mb-1 flex items-center gap-2 text-sm">
                <ShieldCheck className="w-4 h-4" /> Mutation Score Formula
              </h4>
              <p className="text-sm text-sky-800 dark:text-sky-200/90">
                Computed by the backend as{' '}
                <code className="bg-white/80 dark:bg-slate-900 px-1.5 py-0.5 rounded text-xs font-mono">
                  killed / (killed + survived)
                </code>{' '}
                ({killed} killed out of {stats.valid_mutations} valid mutants; {timeout} timeout tracked separately).
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mutation Log Table */}
      {mutations.length === 0 ? (
        <EmptyState
          icon={Bug}
          title="No mutation test records"
          description="Record your first mutant outcome to calculate mutation score and identify weak test coverage."
          action={
            <Button variant="primary" size="sm" icon={Plus} onClick={() => setCreateOpen(true)}>
              Record Mutation Test
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader
            title="Detailed Mutation Log"
            subtitle={`${filteredMutations.length} of ${mutations.length} records shown`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filter file or test..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
                  {['all', 'killed', 'survived', 'timeout'].map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setResultFilter(status)}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer',
                        resultFilter === status
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      )}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 dark:text-slate-400 uppercase bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">ID</th>
                  <th className="px-6 py-3.5 font-semibold">File</th>
                  <th className="px-6 py-3.5 font-semibold">Mutated Expression</th>
                  <th className="px-6 py-3.5 font-semibold">Status</th>
                  <th className="px-6 py-3.5 font-semibold">Related Test</th>
                  <th className="px-6 py-3.5 font-semibold">Duration</th>
                  <th className="px-6 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMutations.map((mut) => (
                  <tr
                    key={mut.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {mut.id}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {mut.file}
                    </td>
                    <td className="px-6 py-4">
                      <code className="bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md text-xs text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-mono">
                        {mut.expression}
                      </code>
                    </td>
                    <td className="px-6 py-4">
                      <Badge
                        variant={
                          mut.result === 'Killed'
                            ? 'success'
                            : mut.result === 'Survived'
                            ? 'error'
                            : 'warning'
                        }
                        dot
                      >
                        {mut.result}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 font-mono text-xs">
                      {mut.test}
                    </td>
                    <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-mono text-xs">
                      {mut.duration}s
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(mut)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        title="Delete record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredMutations.length === 0 && (
                  <tr>
                    <td colSpan="7" className="px-6 py-10 text-center text-slate-500 dark:text-slate-400">
                      No mutation records match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Record Mutation Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Record Mutation Test"
        subtitle="Persist a mutation testing execution result in the backend"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="mutation-create-form" size="sm" loading={saving}>
              Save Record
            </Button>
          </>
        }
      >
        <form id="mutation-create-form" onSubmit={handleCreateMutation} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-sm text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Target File *
              </label>
              <input
                type="text"
                required
                value={formState.file_name}
                onChange={(e) => setFormState((p) => ({ ...p, file_name: e.target.value }))}
                placeholder="e.g. authService.js"
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Result *
              </label>
              <select
                value={formState.result}
                onChange={(e) => setFormState((p) => ({ ...p, result: e.target.value }))}
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="killed">Killed</option>
                <option value="survived">Survived</option>
                <option value="timeout">Timeout</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Mutated Expression *
            </label>
            <input
              type="text"
              required
              value={formState.mutation_expression}
              onChange={(e) => setFormState((p) => ({ ...p, mutation_expression: e.target.value }))}
              placeholder="e.g. if (token !== null)"
              className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Related Test *
              </label>
              <input
                type="text"
                required
                value={formState.test_name}
                onChange={(e) => setFormState((p) => ({ ...p, test_name: e.target.value }))}
                placeholder="e.g. rejectsExpiredToken()"
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Execution Duration (s)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={formState.duration}
                onChange={(e) => setFormState((p) => ({ ...p, duration: e.target.value }))}
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Mutation Test"
        message={`Remove mutation record "${deleteTarget?.id}" (${deleteTarget?.file})? Mutation score will be recalculated automatically.`}
      />
    </div>
  );
}
