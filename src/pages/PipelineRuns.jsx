import React, { useEffect, useState, useCallback } from 'react';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { StatusBadge } from './Overview';
import { pipelineService } from '../services/pipelineService';
import { Search, Filter, ChevronLeft, ChevronRight, X, Terminal, GitBranch, GitCommit, AlertCircle, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { useSearchParams } from 'react-router-dom';

const PAGE_SIZE = 10;

function formatLogOutput(run) {
  let elapsed = 0;
  const pad = (sec) => {
    const mins = String(Math.floor(sec / 60)).padStart(2, '0');
    const rem = String(sec % 60).padStart(2, '0');
    return `00:${mins}:${rem}`;
  };
  const lines = [
    `[${pad(elapsed)}] Starting workflow '${run.workflowName}' (${run.id})`,
    `[${pad(elapsed)}] Branch: '${run.branch}' @ ${run.commitSha} (trigger: ${run.triggerType})`,
  ];
  for (const stage of run.stages || []) {
    lines.push(`[${pad(elapsed)}] Running stage '${stage.name}'...`);
    elapsed += Number(stage.duration || 0);
    lines.push(`[${pad(elapsed)}] Stage '${stage.name}' finished with status: ${stage.status} (${stage.duration}s)`);
  }
  if (run.status === 'failed' && run.failureMessage) {
    lines.push(`[${pad(elapsed)}] ERR! ${run.failureMessage}`);
    lines.push(`[${pad(elapsed)}] Workflow failed with exit code 1.`);
  } else if (run.status === 'cancelled') {
    lines.push(`[${pad(elapsed)}] Workflow cancelled before completion.`);
  } else if (run.status === 'success') {
    lines.push(`[${pad(elapsed)}] Workflow completed successfully.`);
  }
  return lines.join('\n');
}

export default function PipelineRuns() {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedRunId, setSelectedRunId] = useState(searchParams.get('id'));
  const [selectedRun, setSelectedRun] = useState(null);
  const [drawerError, setDrawerError] = useState('');

  const loadRuns = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await pipelineService.getRuns();
      setRuns(data);
    } catch (err) {
      setError(err.message || 'Failed to load pipeline runs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  useEffect(() => {
    if (selectedRunId) {
      setSelectedRun(null);
      setDrawerError('');
      pipelineService
        .getRunById(selectedRunId)
        .then((run) => setSelectedRun(run))
        .catch((err) => setDrawerError(err.message || 'Failed to load run details.'));
    } else {
      setSelectedRun(null);
      setDrawerError('');
    }
  }, [selectedRunId]);

  const filteredRuns = runs.filter((run) => {
    const matchesStatus = statusFilter === 'all' || run.status === statusFilter;
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      run.workflowName.toLowerCase().includes(term) ||
      String(run.id).toLowerCase().includes(term) ||
      run.branch.toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  const totalPages = Math.max(1, Math.ceil(filteredRuns.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRuns = filteredRuns.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const closeDrawer = () => {
    setSelectedRunId(null);
    setSearchParams({});
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600"></div></div>;
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-red-700">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-semibold">Unable to load pipeline runs</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadRuns}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 relative flex">
      <div className={`flex-1 transition-all duration-300 ${selectedRunId ? 'lg:mr-[400px]' : ''}`}>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search by workflow, run ID or branch..." 
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
          <Button variant="secondary" icon={Filter} onClick={() => setShowFilters((prev) => !prev)}>
            Filters
          </Button>
        </div>

        {showFilters && (
          <div className="mb-4 p-3 bg-white border border-slate-200 rounded-lg flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-2">Status:</span>
            {['all', 'success', 'failed', 'cancelled', 'running'].map((status) => (
              <button
                key={status}
                onClick={() => {
                  setStatusFilter(status);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  statusFilter === status
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        )}

        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4">Run ID</th>
                  <th className="px-6 py-4">Workflow</th>
                  <th className="px-6 py-4">Branch</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Duration</th>
                  <th className="px-6 py-4">Date</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRuns.map((run) => (
                  <tr 
                    key={run.id} 
                    onClick={() => setSelectedRunId(run.id)}
                    className="bg-white border-b border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="px-6 py-4 font-medium text-slate-900">{run.id}</td>
                    <td className="px-6 py-4 font-medium text-slate-700">{run.workflowName}</td>
                    <td className="px-6 py-4 flex items-center gap-2 text-slate-600">
                      <GitBranch className="w-4 h-4 text-slate-400" />
                      {run.branch}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={run.status} />
                    </td>
                    <td className="px-6 py-4">{run.duration}s</td>
                    <td className="px-6 py-4 text-slate-500">{format(new Date(run.executionDate), 'MMM d, yyyy HH:mm')}</td>
                  </tr>
                ))}
                {paginatedRuns.length === 0 && (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center text-slate-500">
                      No pipeline runs found matching your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between">
            <span className="text-sm text-slate-500">Showing {paginatedRuns.length} of {filteredRuns.length} runs</span>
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
                Next <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Run Details Drawer */}
      {selectedRunId && (
        <div className="fixed inset-y-0 right-0 w-[400px] max-w-full bg-white shadow-2xl border-l border-slate-200 flex flex-col z-40 transform transition-transform animate-in slide-in-from-right">
          {drawerError ? (
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-bold text-slate-800">Run Details</h2>
                <button onClick={closeDrawer} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {drawerError}
              </div>
            </div>
          ) : selectedRun ? (
            <>
              <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h2 className="text-lg font-bold text-slate-800">{selectedRun.workflowName}</h2>
                    <StatusBadge status={selectedRun.status} />
                  </div>
                  <p className="text-sm text-slate-500">{selectedRun.id} • Triggered by {selectedRun.triggerType}</p>
                </div>
                <button onClick={closeDrawer} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-sm">
                    <span className="block text-slate-500 mb-1 flex items-center gap-1"><GitBranch className="w-3 h-3" /> Branch</span>
                    <span className="font-medium text-slate-800">{selectedRun.branch}</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-sm">
                    <span className="block text-slate-500 mb-1 flex items-center gap-1"><GitCommit className="w-3 h-3" /> Commit</span>
                    <span className="font-mono text-slate-800">{selectedRun.commitSha}</span>
                  </div>
                </div>

                {selectedRun.status === 'failed' && selectedRun.failureMessage && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                    <h4 className="text-sm font-semibold text-red-800 mb-1 flex items-center gap-2">
                      <Terminal className="w-4 h-4" /> Build Failure
                    </h4>
                    <p className="text-sm text-red-600">{selectedRun.failureMessage}</p>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-semibold text-slate-800 mb-4">Pipeline Stages</h3>
                  <div className="space-y-3">
                    {selectedRun.stages.map((stage, idx) => (
                      <div key={stage.id || idx} className="flex items-center justify-between p-3 border border-slate-200 rounded-lg bg-white">
                        <div className="flex items-center gap-3">
                          <StatusBadge status={stage.status} />
                          <span className="text-sm font-medium text-slate-700">{stage.name}</span>
                        </div>
                        <span className="text-sm text-slate-500 font-mono">{stage.duration}s</span>
                      </div>
                    ))}
                    {selectedRun.stages.length === 0 && (
                      <p className="text-sm text-slate-500">No stage records for this run.</p>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-800 mb-4">Execution Log Output</h3>
                  <div className="bg-navy-900 text-slate-300 p-4 rounded-lg text-xs font-mono whitespace-pre-wrap overflow-x-auto h-48 border border-slate-800">
                    {formatLogOutput(selectedRun)}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-full"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600"></div></div>
          )}
        </div>
      )}
    </div>
  );
}
