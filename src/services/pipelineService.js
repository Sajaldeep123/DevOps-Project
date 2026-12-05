import { apiRequest } from './api';

function mapRun(run) {
  if (!run) return null;
  return {
    id: run.run_id || String(run.id),
    dbId: run.id,
    runId: run.run_id || String(run.id),
    workflowName: run.workflow_name,
    branch: run.branch,
    commitSha: run.commit_sha,
    status: run.status,
    duration: run.duration,
    triggerType: run.trigger_type,
    executionDate: run.execution_date,
    failureMessage: run.failure_message,
    executionLogs: run.execution_logs,
    createdAt: run.created_at,
    stages: (run.stages || []).map((stage) => ({
      id: stage.id,
      name: stage.stage_name,
      duration: stage.duration,
      status: stage.status,
    })),
  };
}

function mapStageMetric(stage) {
  return {
    name: stage.stage_name || stage.name,
    avgDuration: stage.avg_duration,
    failureRate: stage.failure_rate,
    runs: stage.runs,
    status: stage.status,
  };
}

function mapRecommendation(rec) {
  return {
    id: rec.id,
    title: rec.title,
    stage: rec.stage,
    priority: rec.priority,
    problem: rec.problem,
    metric: rec.metric,
    action: rec.recommended_action,
    benefit: rec.expected_benefit,
    reviewed: Boolean(rec.reviewed),
    createdAt: rec.created_at,
  };
}

function capitalize(val) {
  if (!val) return '';
  const str = String(val);
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function mapMutation(mut) {
  return {
    id: `mut-${mut.id}`,
    dbId: mut.id,
    file: mut.file_name,
    expression: mut.mutation_expression,
    result: capitalize(mut.result),
    rawResult: String(mut.result || '').toLowerCase(),
    test: mut.test_name,
    duration: mut.duration,
    createdAt: mut.created_at,
  };
}

export const pipelineService = {
  // Dashboard
  getDashboardStats: async () => {
    return apiRequest('/dashboard/stats');
  },

  getTrendData: async () => {
    const res = await apiRequest('/dashboard/trends');
    return res.trends || [];
  },

  getStageMetrics: async () => {
    const res = await apiRequest('/dashboard/stage-metrics');
    return (res.stages || []).map(mapStageMetric);
  },

  getRecentRuns: async (limit = 5) => {
    const res = await apiRequest(`/dashboard/recent-runs?limit=${limit}`);
    return (res.runs || []).map(mapRun);
  },

  // Pipeline Runs
  getRuns: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.status && params.status !== 'all') query.set('status', params.status);
    if (params.search) query.set('search', params.search);
    const qs = query.toString();
    const res = await apiRequest(`/runs${qs ? `?${qs}` : ''}`);
    return (res.runs || []).map(mapRun);
  },

  getRunById: async (id) => {
    const res = await apiRequest(`/runs/${encodeURIComponent(id)}`);
    return mapRun(res);
  },

  createRun: async (payload) => {
    const res = await apiRequest('/runs', { method: 'POST', body: payload });
    return mapRun(res);
  },

  updateRun: async (id, payload) => {
    const res = await apiRequest(`/runs/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
    });
    return mapRun(res);
  },

  deleteRun: async (id) => {
    return apiRequest(`/runs/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Analytics
  getAnalyticsOverview: async () => {
    return apiRequest('/analytics/overview');
  },

  getAnalyticsTrends: async () => {
    const res = await apiRequest('/analytics/trends');
    return res.trends || [];
  },

  getAnalyticsStages: async () => {
    const res = await apiRequest('/analytics/stages');
    return (res.stages || []).map(mapStageMetric);
  },

  // Optimization Recommendations
  getRecommendations: async () => {
    const res = await apiRequest('/optimization/recommendations');
    return (res.recommendations || []).map(mapRecommendation);
  },

  updateRecommendation: async (id, payload) => {
    const res = await apiRequest(`/optimization/recommendations/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return mapRecommendation(res);
  },

  createRecommendation: async (payload) => {
    const res = await apiRequest('/optimization/recommendations', {
      method: 'POST',
      body: payload,
    });
    return mapRecommendation(res);
  },

  deleteRecommendation: async (id) => {
    return apiRequest(`/optimization/recommendations/${id}`, { method: 'DELETE' });
  },

  analyzeOptimizations: async () => {
    const res = await apiRequest('/optimization/analyze', { method: 'POST' });
    return (res.recommendations || []).map(mapRecommendation);
  },

  // Mutation Testing
  getMutationTests: async () => {
    const res = await apiRequest('/mutation');
    return (res.mutations || []).map(mapMutation);
  },

  createMutationTest: async (payload) => {
    const res = await apiRequest('/mutation', { method: 'POST', body: payload });
    return mapMutation(res);
  },

  deleteMutationTest: async (dbId) => {
    return apiRequest(`/mutation/${dbId}`, { method: 'DELETE' });
  },

  getMutationStats: async () => {
    return apiRequest('/mutation/stats');
  },

  // Comparison
  calculateComparison: async (payload) => {
    return apiRequest('/comparison/calculate', {
      method: 'POST',
      body: payload,
    });
  },

  getComparisonHistory: async (limit = 20) => {
    const res = await apiRequest(`/comparison/history?limit=${limit}`);
    return res.history || [];
  },

  deleteComparison: async (id) => {
    return apiRequest(`/comparison/history/${id}`, { method: 'DELETE' });
  },

  // Settings & Health
  getHealth: async (customBaseUrl) => {
    return apiRequest('/health', {
      baseUrl: customBaseUrl,
      timeoutMs: 5000,
    });
  },

  getSettings: async (customBaseUrl) => {
    return apiRequest('/settings', { baseUrl: customBaseUrl });
  },

  updateSettings: async (payload, customBaseUrl) => {
    return apiRequest('/settings', {
      method: 'PUT',
      body: payload,
      baseUrl: customBaseUrl,
    });
  },
};
