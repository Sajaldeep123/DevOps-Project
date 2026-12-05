import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Modal, ConfirmDialog } from '../components/common/Modal';
import { TableSkeleton } from '../components/common/Skeleton';
import { EmptyState, ErrorBanner } from '../components/common/EmptyState';
import { pipelineService } from '../services/pipelineService';
import { useToast } from '../context/hooks';
import {
  Zap,
  CheckCircle2,
  Info,
  ArrowRight,
  Plus,
  Trash2,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { cn } from '../utils/utils';

const EMPTY_REC_FORM = {
  title: '',
  stage: '',
  priority: 'High',
  problem: '',
  metric: '',
  recommended_action: '',
  expected_benefit: '',
};

export default function OptimizationCenter() {
  const { toast } = useToast();

  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [selectedRec, setSelectedRec] = useState(null);
  const [filter, setFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [recForm, setRecForm] = useState(EMPTY_REC_FORM);
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchRecommendations = useCallback(async () => {
    try {
      const data = await pipelineService.getRecommendations();
      setRecommendations(data);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load optimization recommendations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    pipelineService
      .getRecommendations()
      .then((data) => {
        if (!cancelled) {
          setRecommendations(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Failed to load optimization recommendations.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRunAnalyzer = async () => {
    setAnalyzing(true);
    try {
      const beforeCount = recommendations.length;
      const updatedList = await pipelineService.analyzeOptimizations();
      setRecommendations(updatedList);
      const added = Math.max(0, updatedList.length - beforeCount);
      toast.success(
        added > 0
          ? `Analyzer generated ${added} new optimization recommendation(s) from pipeline metrics.`
          : 'Pipeline metrics analyzed. All applicable recommendations are already listed.',
        'Analysis Complete'
      );
    } catch (err) {
      toast.error(err.message || 'Failed to analyze pipeline metrics.');
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleReviewed = async (rec) => {
    setUpdatingId(rec.id);
    try {
      const updated = await pipelineService.updateRecommendation(rec.id, {
        reviewed: !rec.reviewed,
      });
      setRecommendations((prev) => prev.map((item) => (item.id === rec.id ? updated : item)));
      if (selectedRec && selectedRec.id === rec.id) {
        setSelectedRec(updated);
      }
      toast.success(
        updated.reviewed ? 'Marked recommendation as reviewed.' : 'Reopened recommendation.',
        'Updated'
      );
    } catch (err) {
      toast.error(err.message || 'Failed to update recommendation.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreateRec = async (e) => {
    e.preventDefault();
    setFormError('');

    const requiredFields = [
      'title',
      'stage',
      'priority',
      'problem',
      'metric',
      'recommended_action',
      'expected_benefit',
    ];
    for (const key of requiredFields) {
      if (!String(recForm[key] || '').trim()) {
        setFormError('All fields are required.');
        return;
      }
    }

    setCreating(true);
    try {
      const created = await pipelineService.createRecommendation(recForm);
      setRecommendations((prev) => [...prev, created]);
      setCreateOpen(false);
      setRecForm(EMPTY_REC_FORM);
      toast.success('Optimization recommendation saved to backend.', 'Created');
    } catch (err) {
      setFormError(err.message || 'Failed to create recommendation.');
    } finally {
      setCreating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await pipelineService.deleteRecommendation(deleteTarget.id);
      setRecommendations((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      if (selectedRec && selectedRec.id === deleteTarget.id) {
        setSelectedRec(null);
      }
      toast.success('Recommendation removed.', 'Deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Failed to delete recommendation.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredRecs = recommendations.filter((rec) => {
    if (filter === 'pending') return !rec.reviewed;
    if (filter === 'reviewed') return rec.reviewed;
    return true;
  });

  if (loading) {
    return <TableSkeleton rows={4} cols={4} />;
  }

  if (error) {
    return (
      <ErrorBanner
        title="Unable to load optimization recommendations"
        message={error}
        onRetry={() => {
          setLoading(true);
          fetchRecommendations();
        }}
      />
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Optimization Center
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Analyze stored pipeline stage metrics and manage actionable optimization recommendations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex bg-slate-200/80 dark:bg-slate-800 p-1 rounded-xl">
            {['all', 'pending', 'reviewed'].map((tab) => (
              <button
                key={tab}
                type="button"
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer',
                  filter === tab
                    ? 'bg-white dark:bg-slate-900 shadow-xs text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                )}
                onClick={() => setFilter(tab)}
              >
                {tab}
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            size="sm"
            icon={Sparkles}
            loading={analyzing}
            onClick={handleRunAnalyzer}
          >
            {analyzing ? 'Analyzing...' : 'Run Analyzer'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => {
              setRecForm(EMPTY_REC_FORM);
              setFormError('');
              setCreateOpen(true);
            }}
          >
            Add Recommendation
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {filteredRecs.map((rec) => (
            <Card key={rec.id} hover className={rec.reviewed ? 'opacity-80' : ''}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start gap-4 mb-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        'p-2.5 rounded-xl shrink-0',
                        rec.reviewed
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                          : 'bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400'
                      )}
                    >
                      {rec.reviewed ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <Zap className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center flex-wrap gap-2">
                        <h3 className="font-semibold text-base text-slate-900 dark:text-white">
                          {rec.title}
                        </h3>
                        {rec.reviewed && <Badge variant="success">Reviewed</Badge>}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Stage: <span className="font-medium text-slate-700 dark:text-slate-300">{rec.stage}</span> &bull; Metric:{' '}
                        <span className="font-mono">{rec.metric}</span>
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      rec.priority === 'Critical'
                        ? 'error'
                        : rec.priority === 'High'
                        ? 'warning'
                        : 'info'
                    }
                  >
                    {rec.priority}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-5 text-sm">
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="block text-xs text-slate-500 dark:text-slate-400 font-semibold mb-1">
                      Identified Problem
                    </span>
                    <span className="text-slate-700 dark:text-slate-200 text-xs sm:text-sm">
                      {rec.problem}
                    </span>
                  </div>
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="block text-xs text-slate-500 dark:text-slate-400 font-semibold mb-1">
                      Recommended Action
                    </span>
                    <span className="text-slate-700 dark:text-slate-200 text-xs sm:text-sm">
                      {rec.action}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <div className="flex items-center text-xs font-semibold text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/60 px-3 py-1.5 rounded-full border border-violet-200/70 dark:border-violet-800/60">
                    <Zap className="w-3.5 h-3.5 mr-1.5" />
                    {rec.benefit}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="xs"
                      icon={Trash2}
                      onClick={() => setDeleteTarget(rec)}
                      className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      Delete
                    </Button>
                    <Button variant="ghost" size="xs" onClick={() => setSelectedRec(rec)}>
                      Details <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </Button>
                    <Button
                      variant={rec.reviewed ? 'secondary' : 'primary'}
                      size="xs"
                      icon={rec.reviewed ? RotateCcw : CheckCircle2}
                      loading={updatingId === rec.id}
                      onClick={() => toggleReviewed(rec)}
                    >
                      {rec.reviewed ? 'Reopen' : 'Mark Reviewed'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {filteredRecs.length === 0 && (
            <EmptyState
              icon={Zap}
              title="No recommendations in this view"
              description={
                recommendations.length === 0
                  ? 'Click "Run Analyzer" to inspect stored pipeline stage metrics and generate optimization insights.'
                  : 'Try switching the filter tab or running the analyzer after recording new pipeline runs.'
              }
              action={
                <Button
                  variant="primary"
                  size="sm"
                  icon={Sparkles}
                  loading={analyzing}
                  onClick={handleRunAnalyzer}
                >
                  Run Pipeline Analyzer
                </Button>
              }
            />
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="How the Analyzer Works" icon={Info} />
            <CardContent className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
              <p className="text-xs sm:text-sm leading-relaxed">
                The backend rule engine inspects aggregated stage durations and failure rates from your stored pipeline runs.
              </p>
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                    1
                  </div>
                  <p className="text-xs leading-relaxed">
                    <strong>Dependency & Build Caching:</strong> Flags <em>Install Dependencies</em> (&ge;30s) and <em>Build</em> (&ge;60s) stages lacking cache hits.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                    2
                  </div>
                  <p className="text-xs leading-relaxed">
                    <strong>Parallel Testing:</strong> Flags <em>Test</em> stages averaging &ge;90s or &ge;10% failure rate for suite splitting.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="w-5 h-5 rounded-full bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                    3
                  </div>
                  <p className="text-xs leading-relaxed">
                    <strong>Stability Checks:</strong> Highlights any custom stage with &gt;10% failure rate for pre-flight validation.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Details Modal */}
      <Modal
        isOpen={Boolean(selectedRec)}
        onClose={() => setSelectedRec(null)}
        title={selectedRec?.title || ''}
        subtitle={selectedRec ? `Stage: ${selectedRec.stage} • Metric: ${selectedRec.metric}` : ''}
        footer={
          selectedRec && (
            <>
              <Button variant="secondary" size="sm" onClick={() => setSelectedRec(null)}>
                Close
              </Button>
              <Button
                variant={selectedRec.reviewed ? 'secondary' : 'primary'}
                size="sm"
                loading={updatingId === selectedRec.id}
                onClick={() => toggleReviewed(selectedRec)}
              >
                {selectedRec.reviewed ? 'Reopen Recommendation' : 'Mark as Reviewed'}
              </Button>
            </>
          )
        }
      >
        {selectedRec && (
          <div className="space-y-3 text-sm">
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800">
              <span className="block text-xs text-slate-500 dark:text-slate-400 font-semibold mb-1">
                Problem
              </span>
              <p className="text-slate-700 dark:text-slate-200">{selectedRec.problem}</p>
            </div>
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800">
              <span className="block text-xs text-slate-500 dark:text-slate-400 font-semibold mb-1">
                Recommended Action
              </span>
              <p className="text-slate-700 dark:text-slate-200">{selectedRec.action}</p>
            </div>
            <div className="p-3.5 bg-violet-50 dark:bg-violet-950/50 rounded-xl border border-violet-200/70 dark:border-violet-800/60 text-violet-800 dark:text-violet-200 font-medium">
              Expected Benefit: {selectedRec.benefit}
            </div>
          </div>
        )}
      </Modal>

      {/* Create Recommendation Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Optimization Recommendation"
        subtitle="Save a custom pipeline improvement action to the backend"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" form="rec-create-form" size="sm" loading={creating}>
              Save Recommendation
            </Button>
          </>
        }
      >
        <form id="rec-create-form" onSubmit={handleCreateRec} className="space-y-3.5">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-sm text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Title *
            </label>
            <input
              type="text"
              required
              value={recForm.title}
              onChange={(e) => setRecForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Enable Docker Layer Caching"
              className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Affected Stage *
              </label>
              <input
                type="text"
                required
                value={recForm.stage}
                onChange={(e) => setRecForm((p) => ({ ...p, stage: e.target.value }))}
                placeholder="e.g. Build"
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Priority *
              </label>
              <select
                value={recForm.priority}
                onChange={(e) => setRecForm((p) => ({ ...p, priority: e.target.value }))}
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Observed Metric *
              </label>
              <input
                type="text"
                required
                value={recForm.metric}
                onChange={(e) => setRecForm((p) => ({ ...p, metric: e.target.value }))}
                placeholder="e.g. 120s average duration"
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Expected Benefit *
              </label>
              <input
                type="text"
                required
                value={recForm.expected_benefit}
                onChange={(e) => setRecForm((p) => ({ ...p, expected_benefit: e.target.value }))}
                placeholder="e.g. ~40s saved per run"
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Problem Description *
            </label>
            <textarea
              rows={2}
              required
              value={recForm.problem}
              onChange={(e) => setRecForm((p) => ({ ...p, problem: e.target.value }))}
              placeholder="Describe the bottleneck or instability..."
              className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Recommended Action *
            </label>
            <textarea
              rows={2}
              required
              value={recForm.recommended_action}
              onChange={(e) => setRecForm((p) => ({ ...p, recommended_action: e.target.value }))}
              placeholder="Steps to implement the fix..."
              className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Recommendation"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
