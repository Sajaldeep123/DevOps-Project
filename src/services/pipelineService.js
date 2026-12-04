// src/services/pipelineService.js
import { mockPipelineRuns, mockRecommendations, mockMutationTests, mockStageMetrics, mockTrendData } from '../data/mockData';

// TODO: Replace these mock functions with actual fetch calls to the Python Flask Backend later.
// e.g. return fetch(`${API_BASE_URL}/api/runs`).then(res => res.json());

export const pipelineService = {
  getRuns: async () => {
    return new Promise((resolve) => setTimeout(() => resolve([...mockPipelineRuns]), 400));
  },
  
  getRunById: async (id) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const run = mockPipelineRuns.find(r => r.id === id);
        resolve(run || null);
      }, 300);
    });
  },

  getRecommendations: async () => {
    return new Promise((resolve) => setTimeout(() => resolve([...mockRecommendations]), 500));
  },

  getMutationTests: async () => {
    return new Promise((resolve) => setTimeout(() => resolve([...mockMutationTests]), 600));
  },

  getStageMetrics: async () => {
    return new Promise((resolve) => setTimeout(() => resolve([...mockStageMetrics]), 300));
  },

  getTrendData: async () => {
    return new Promise((resolve) => setTimeout(() => resolve([...mockTrendData]), 300));
  }
};
