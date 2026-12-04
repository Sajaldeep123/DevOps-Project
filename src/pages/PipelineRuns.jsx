import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { StatusBadge } from './Overview';
import { pipelineService } from '../services/pipelineService';
import { Search, Filter, ChevronLeft, ChevronRight, X, Terminal, GitBranch, GitCommit } from 'lucide-react';
import { format } from 'date-fns';
import { useSearchParams } from 'react-router-dom';

export default function PipelineRuns() {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedRunId, setSelectedRunId] = useState(searchParams.get('id'));
  const [selectedRun, setSelectedRun] = useState(null);

  useEffect(() => {
    pipelineService.getRuns().then(data => {
      setRuns(data);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (selectedRunId) {
      pipelineService.getRunById(selectedRunId).then(run => setSelectedRun(run));
    } else {
      setSelectedRun(null);
    }
  }, [selectedRunId]);

  const filteredRuns = runs.filter(run => 
    run.workflowName.toLowerCase().includes(searchTerm.toLowerCase()) || 
    run.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    run.branch.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const closeDrawer = () => {
    setSelectedRunId(null);
    setSearchParams({});
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600"></div></div>;
  }

  return (
    <div className="space-y-6 relative flex">
      <div className={`flex-1 transition-all duration-300 ${selectedRunId ? 'mr-[400px]' : ''}`}>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search by workflow, run ID or branch..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
          <Button variant="secondary" icon={Filter}>Filters</Button>
        </div>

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
                {filteredRuns.map((run) => (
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
                {filteredRuns.length === 0 && (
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
            <span className="text-sm text-slate-500">Showing {filteredRuns.length} runs</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" icon={ChevronLeft} disabled>Prev</Button>
              <Button variant="secondary" size="sm">Next <ChevronRight className="w-4 h-4 ml-2" /></Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Run Details Drawer */}
      {selectedRunId && (
        <div className="fixed inset-y-0 right-0 w-[400px] bg-white shadow-2xl border-l border-slate-200 flex flex-col z-40 transform transition-transform animate-in slide-in-from-right">
          {selectedRun ? (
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
                      <div key={idx} className="flex items-center justify-between p-3 border border-slate-200 rounded-lg bg-white">
                        <div className="flex items-center gap-3">
                          <StatusBadge status={stage.status} />
                          <span className="text-sm font-medium text-slate-700">{stage.name}</span>
                        </div>
                        <span className="text-sm text-slate-500 font-mono">{stage.duration}s</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-800 mb-4">Simulated Log Output</h3>
                  <div className="bg-navy-900 text-slate-300 p-4 rounded-lg text-xs font-mono whitespace-pre-wrap overflow-x-auto h-48 border border-slate-800">
                    {`[00:00:00] Starting workflow '${selectedRun.workflowName}'\n[00:00:01] Fetching repository code...\n[00:00:05] Checking out branch '${selectedRun.branch}'\n[00:00:06] Setting up Node.js environment\n[00:00:08] Running npm install...\n[00:00:50] Dependencies installed.\n[00:00:51] Starting build process...\n[00:02:45] Build completed successfully.\n[00:02:46] Running test suite...\n` + 
                    (selectedRun.status === 'failed' ? `[00:03:05] ERR! Test failed: ${selectedRun.failureMessage}\n[00:03:06] Workflow failed with exit code 1.` : `[00:05:30] Tests passed.\n[00:05:31] Deployment starting...\n[00:06:10] Deployment successful.`)}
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
