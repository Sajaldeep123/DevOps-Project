import React, { useEffect, useState, useCallback } from 'react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Modal, ConfirmDialog } from '../components/common/Modal';
import { TableSkeleton } from '../components/common/Skeleton';
import { EmptyState, ErrorBanner } from '../components/common/EmptyState';
import { StatusBadge } from './Overview';
import { pipelineService } from '../services/pipelineService';
import { useToast } from '../context/hooks';
import {
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  X,
  Terminal,
  GitBranch,
  GitCommit,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  PlaySquare,
  Clock,
  Layers,
} from 'lucide-react';
import { format } from 'date-fns';
import { useSearchParams } from 'react-router-dom';
import { cn } from '../utils/utils';

const PAGE_SIZE = 10;

const DEFAULT_STAGES = [
  { stage_name: 'Checkout', duration: 5, status: 'success' },
  { stage_name: 'Install Dependencies', duration: 40, status: 'success' },
  { stage_name: 'Build', duration: 90, status: 'success' },
  { stage_name: 'Test', duration: 120, status: 'success' },
];

function createEmptyRunForm() {
  return {
    workflow_name: '',
    branch: 'main',
    commit_sha: '',
    status: 'success',
    trigger_type: 'push',
    failure_message: '',
    execution_logs: '',
    stages: DEFAULT_STAGES.map((s) => ({ ...s })),
  };
}

export default function PipelineRuns() {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  const selectedRunId = searchParams.get('id');
  const [selectedRun, setSelectedRun] = useState(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerError, setDrawerError] = useState('');

  // Create / Edit modal state
  const [isFormOpen, setIsFormOpen] = useState(() => searchParams.get('new') === '1');
  const [editingRunId, setEditingRunId] = useState(null);
  const [formState, setFormState] = useState(createEmptyRunForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete dialog state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchRuns = useCallback(async () => {
    try {
      const data = await pipelineService.getRuns();
      setRuns(data);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load pipeline runs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    pipelineService
      .getRuns()
      .then((data) => {
        if (!cancelled) {
          setRuns(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Failed to load pipeline runs.');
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
    if (!selectedRunId) {
      return;
    }
    let cancelled = false;
    pipelineService
      .getRunById(selectedRunId)
      .then((run) => {
        if (!cancelled) {
          setSelectedRun(run);
          setDrawerError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSelectedRun(null);
          setDrawerError(err.message || 'Failed to load run details.');
        }
      })
      .finally(() => {
        if (!cancelled) setDrawerLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedRunId]);

  const openRunDrawer = (runId) => {
    setSelectedRun(null);
    setDrawerError('');
    setDrawerLoading(true);
    setSearchParams({ id: runId });
  };

  const closeDrawer = () => {
    setSelectedRun(null);
    setDrawerError('');
    setSearchParams({});
  };

  const openCreateModal = () => {
    setEditingRunId(null);
    setFormState(createEmptyRunForm());
    setFormError('');
    setIsFormOpen(true);
  };

  const openEditModal = (run) => {
    setEditingRunId(run.id);
    setFormState({
      workflow_name: run.workflowName || '',
      branch: run.branch || '',
      commit_sha: run.commitSha || '',
      status: run.status || 'success',
      trigger_type: run.triggerType || 'push',
      failure_message: run.failureMessage || '',
      execution_logs: run.executionLogs || '',
      stages:
        run.stages && run.stages.length > 0
          ? run.stages.map((s) => ({
              stage_name: s.name,
              duration: s.duration,
              status: s.status,
            }))
          : [],
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    if (searchParams.get('new') === '1') {
      setSearchParams({});
    }
  };

  const updateStageRow = (idx, field, value) => {
    setFormState((prev) => ({
      ...prev,
      stages: prev.stages.map((stage, i) =>
        i === idx ? { ...stage, [field]: value } : stage
      ),
    }));
  };

  const addStageRow = () => {
    setFormState((prev) => ({
      ...prev,
      stages: [...prev.stages, { stage_name: '', duration: 10, status: 'success' }],
    }));
  };

  const removeStageRow = (idx) => {
    setFormState((prev) => ({
      ...prev,
      stages: prev.stages.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formState.workflow_name.trim() || !formState.branch.trim() || !formState.commit_sha.trim()) {
      setFormError('Workflow name, branch, and commit SHA are required.');
      return;
    }

    const cleanedStages = formState.stages
      .filter((s) => s.stage_name.trim())
      .map((s) => ({
        stage_name: s.stage_name.trim(),
        duration: Math.max(0, parseInt(s.duration, 10) || 0),
        status: s.status || 'success',
      }));

    const totalDuration = cleanedStages.reduce((acc, s) => acc + s.duration, 0);

    const payload = {
      workflow_name: formState.workflow_name.trim(),
      branch: formState.branch.trim(),
      commit_sha: formState.commit_sha.trim(),
      status: formState.status,
      trigger_type: formState.trigger_type,
      duration: totalDuration,
      failure_message:
        formState.status === 'failed' && formState.failure_message.trim()
          ? formState.failure_message.trim()
          : null,
      execution_logs: formState.execution_logs.trim() ? formState.execution_logs.trim() : null,
      stages: cleanedStages,
    };

    setSaving(true);
    try {
      if (editingRunId) {
        const updated = await pipelineService.updateRun(editingRunId, payload);
        setRuns((prev) => prev.map((r) => (r.id === editingRunId ? updated : r)));
        if (selectedRun && selectedRun.id === editingRunId) {
          setSelectedRun(updated);
        }
        toast.success(`Updated pipeline run ${updated.id}.`, 'Run Updated');
      } else {
        const created = await pipelineService.createRun(payload);
        setRuns((prev) => [created, ...prev]);
        toast.success(`Created pipeline run ${created.id}.`, 'Run Recorded');
      }
      closeFormModal();
    } catch (err) {
      setFormError(err.message || 'Failed to save pipeline run.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await pipelineService.deleteRun(deleteTarget.id);
      setRuns((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      if (selectedRunId === deleteTarget.id) {
        closeDrawer();
      }
      toast.success(`Deleted pipeline run ${deleteTarget.id}.`, 'Run Deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete pipeline run.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredRuns = runs.filter((run) => {
    const matchesStatus = statusFilter === 'all' || run.status === statusFilter;
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      run.workflowName.toLowerCase().includes(term) ||
      String(run.id).toLowerCase().includes(term) ||
      run.branch.toLowerCase().includes(term) ||
      run.commitSha.toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRuns.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRuns = filteredRuns.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (loading) {
    return <TableSkeleton rows={6} cols={6} />;
  }

  if (error) {
    return (
      <ErrorBanner
        title="Unable to load pipeline runs"
        message={error}
        onRetry={() => {
          setLoading(true);
          fetchRuns();
        }}
      />
    );
  }

  return (
    <div className="space-y-5 relative animate-fade-in">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search workflow, run ID, branch, commit..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
          <Button
            variant="secondary"
            size="sm"
            icon={Filter}
            onClick={() => setShowFilters((prev) => !prev)}
          >
            Filters
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => {
              setLoading(true);
              fetchRuns();
            }}
          >
            Refresh
          </Button>
          <Button variant="primary" size="sm" icon={Plus} onClick={openCreateModal}>
            New Run
          </Button>
        </div>
      </div>

      {/* Filter Pills */}
      {showFilters && (
        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-wrap items-center gap-2 animate-fade-in">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            Status:
          </span>
          {['all', 'success', 'failed', 'cancelled', 'running'].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setStatusFilter(status);
                setPage(1);
              }}
              className={cn(
                'px-3 py-1 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer',
                statusFilter === status
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              )}
            >
              {status}
            </button>
          ))}
        </div>
      )}

      {/* Runs Table or Empty State */}
      {runs.length === 0 ? (
        <EmptyState
          icon={PlaySquare}
          title="No pipeline runs in database"
          description="Record a pipeline execution to track stage timings, identify bottlenecks, and view run diagnostics."
          action={
            <Button variant="primary" size="sm" icon={Plus} onClick={openCreateModal}>
              Record First Pipeline Run
            </Button>
          }
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 dark:text-slate-400 uppercase bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">Run ID</th>
                  <th className="px-6 py-3.5 font-semibold">Workflow</th>
                  <th className="px-6 py-3.5 font-semibold">Branch & Commit</th>
                  <th className="px-6 py-3.5 font-semibold">Status</th>
                  <th className="px-6 py-3.5 font-semibold">Duration</th>
                  <th className="px-6 py-3.5 font-semibold">Executed</th>
                  <th className="px-6 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginatedRuns.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => openRunDrawer(run.id)}
                    className={cn(
                      'hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors',
                      selectedRunId === run.id && 'bg-violet-50/50 dark:bg-violet-950/20'
                    )}
                  >
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {run.id}
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-800 dark:text-slate-200">
                      {run.workflowName}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                        <GitBranch className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[140px]">{run.branch}</span>
                        <span className="font-mono text-[11px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-400">
                          {run.commitSha}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={run.status} />
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {run.duration}s
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
                      {run.executionDate
                        ? format(new Date(run.executionDate), 'MMM d, yyyy HH:mm')
                        : '—'}
                    </td>
                    <td
                      className="px-6 py-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(run)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-violet-600 dark:hover:text-violet-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Edit run"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(run)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Delete run"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {paginatedRuns.length === 0 && (
                  <tr>
                    <td colSpan="7" className="px-6 py-12 text-center text-slate-500 dark:text-slate-400">
                      No pipeline runs match your current search or filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Showing {paginatedRuns.length} of {filteredRuns.length} runs
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={ChevronLeft}
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Run Details Drawer */}
      {selectedRunId && (
        <div className="fixed inset-y-0 right-0 w-[440px] max-w-full bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col z-40 animate-slide-in-right">
          {drawerError ? (
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Run Details</h2>
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ErrorBanner title="Failed to load run" message={drawerError} />
            </div>
          ) : drawerLoading || !selectedRun || selectedRun.id !== selectedRunId ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600" />
            </div>
          ) : (
            <>
              <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap mb-1">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                      {selectedRun.workflowName}
                    </h2>
                    <StatusBadge status={selectedRun.status} />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {selectedRun.id} &bull; trigger: {selectedRun.triggerType} &bull; {selectedRun.duration}s
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(selectedRun)}
                    className="p-2 text-slate-400 hover:text-violet-600 dark:hover:text-violet-400 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800"
                    title="Edit run"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(selectedRun)}
                    className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-100/60 dark:hover:bg-rose-950/40"
                    title="Delete run"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700/60 text-sm">
                    <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
                      <GitBranch className="w-3.5 h-3.5" /> Branch
                    </span>
                    <span className="font-medium text-slate-900 dark:text-slate-100 break-all">
                      {selectedRun.branch}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700/60 text-sm">
                    <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
                      <GitCommit className="w-3.5 h-3.5" /> Commit SHA
                    </span>
                    <span className="font-mono text-slate-900 dark:text-slate-100">
                      {selectedRun.commitSha}
                    </span>
                  </div>
                </div>

                {selectedRun.failureMessage && (
                  <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-300 mb-1 flex items-center gap-1.5">
                      <Terminal className="w-4 h-4" /> Failure Diagnostic
                    </h4>
                    <p className="text-sm text-rose-700 dark:text-rose-200">
                      {selectedRun.failureMessage}
                    </p>
                  </div>
                )}

                {/* Visual Stage Breakdown */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-violet-500" /> Pipeline Stages
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {selectedRun.duration}s total
                    </span>
                  </div>

                  {selectedRun.stages.length > 0 ? (
                    <div className="space-y-2.5">
                      {selectedRun.stages.map((stage, idx) => {
                        const pct =
                          selectedRun.duration > 0
                            ? Math.min(100, Math.round((stage.duration / selectedRun.duration) * 100))
                            : 0;
                        return (
                          <div
                            key={stage.id || idx}
                            className="p-3 border border-slate-200/80 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-800/40"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2.5">
                                <StatusBadge status={stage.status} />
                                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                  {stage.name}
                                </span>
                              </div>
                              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                                {stage.duration}s ({pct}%)
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-all',
                                  stage.status === 'failed'
                                    ? 'bg-rose-500'
                                    : stage.status === 'cancelled'
                                    ? 'bg-slate-400'
                                    : 'bg-violet-500'
                                )}
                                style={{ width: `${Math.max(4, pct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400 italic">
                      No stage records attached to this run.
                    </p>
                  )}
                </div>

                {/* Actual Execution Logs */}
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-1.5">
                    <Terminal className="w-4 h-4 text-slate-400" /> Execution Logs
                  </h3>
                  {selectedRun.executionLogs ? (
                    <pre className="bg-navy-950 text-slate-200 p-4 rounded-xl text-xs font-mono whitespace-pre-wrap overflow-x-auto max-h-60 border border-slate-800">
                      {selectedRun.executionLogs}
                    </pre>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                      No raw execution logs were recorded for this run. Edit the run to attach actual runner logs if available.
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Create / Edit Run Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={closeFormModal}
        title={editingRunId ? `Edit Pipeline Run (${editingRunId})` : 'Record Pipeline Run'}
        subtitle="Persist pipeline execution metadata and stage timings to the backend"
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={closeFormModal} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="pipeline-run-form" size="sm" loading={saving}>
              {editingRunId ? 'Save Changes' : 'Create Run'}
            </Button>
          </>
        }
      >
        <form id="pipeline-run-form" onSubmit={handleSubmitForm} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-sm text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Workflow Name *
              </label>
              <input
                type="text"
                required
                value={formState.workflow_name}
                onChange={(e) => setFormState((p) => ({ ...p, workflow_name: e.target.value }))}
                placeholder="e.g. Production CI/CD"
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Branch *
              </label>
              <input
                type="text"
                required
                value={formState.branch}
                onChange={(e) => setFormState((p) => ({ ...p, branch: e.target.value }))}
                placeholder="e.g. main"
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Commit SHA *
              </label>
              <input
                type="text"
                required
                value={formState.commit_sha}
                onChange={(e) => setFormState((p) => ({ ...p, commit_sha: e.target.value }))}
                placeholder="e.g. a1b2c3d"
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={formState.status}
                onChange={(e) => setFormState((p) => ({ ...p, status: e.target.value }))}
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                <option value="success">Success</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
                <option value="running">Running</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Trigger Type
              </label>
              <select
                value={formState.trigger_type}
                onChange={(e) => setFormState((p) => ({ ...p, trigger_type: e.target.value }))}
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                <option value="push">Push</option>
                <option value="pull_request">Pull Request</option>
                <option value="schedule">Schedule</option>
                <option value="manual">Manual</option>
              </select>
            </div>
          </div>

          {formState.status === 'failed' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Failure Message
              </label>
              <input
                type="text"
                value={formState.failure_message}
                onChange={(e) => setFormState((p) => ({ ...p, failure_message: e.target.value }))}
                placeholder="Describe why the pipeline run failed..."
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
          )}

          {/* Dynamic Stages Builder */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Pipeline Stages (Total:{' '}
                {formState.stages.reduce((acc, s) => acc + (parseInt(s.duration, 10) || 0), 0)}s)
              </label>
              <Button type="button" variant="ghost" size="xs" icon={Plus} onClick={addStageRow}>
                Add Stage
              </Button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {formState.stages.map((stage, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={stage.stage_name}
                    onChange={(e) => updateStageRow(idx, 'stage_name', e.target.value)}
                    placeholder="Stage name"
                    className="col-span-5 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="number"
                    min="0"
                    value={stage.duration}
                    onChange={(e) => updateStageRow(idx, 'duration', e.target.value)}
                    placeholder="Sec"
                    className="col-span-3 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                  />
                  <select
                    value={stage.status}
                    onChange={(e) => updateStageRow(idx, 'status', e.target.value)}
                    className="col-span-3 px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="success">success</option>
                    <option value="failed">failed</option>
                    <option value="cancelled">cancelled</option>
                    <option value="running">running</option>
                    <option value="skipped">skipped</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeStageRow(idx)}
                    className="col-span-1 p-1 text-slate-400 hover:text-rose-600 flex justify-center"
                    aria-label="Remove stage"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Execution Logs (Optional)
            </label>
            <textarea
              rows={3}
              value={formState.execution_logs}
              onChange={(e) => setFormState((p) => ({ ...p, execution_logs: e.target.value }))}
              placeholder="Paste actual CI runner output logs here if available..."
              className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Pipeline Run"
        message={`Are you sure you want to permanently delete pipeline run "${deleteTarget?.id}" (${deleteTarget?.workflowName})? This will also remove its stages and metric snapshots.`}
      />
    </div>
  );
}
