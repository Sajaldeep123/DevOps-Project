// src/data/mockData.js

export const mockPipelineRuns = [
  {
    id: "run-4029",
    workflowName: "Production Deploy",
    branch: "main",
    commitSha: "a1b2c3d",
    status: "success",
    duration: 420, // seconds
    triggerType: "push",
    executionDate: "2024-03-15T14:30:00Z",
    stages: [
      { name: "Checkout", duration: 5, status: "success" },
      { name: "Install Dependencies", duration: 45, status: "success" },
      { name: "Build", duration: 120, status: "success" },
      { name: "Test", duration: 210, status: "success" },
      { name: "Deploy", duration: 40, status: "success" },
    ]
  },
  {
    id: "run-4028",
    workflowName: "PR Checks",
    branch: "feature/new-login",
    commitSha: "e4f5g6h",
    status: "failed",
    duration: 185,
    triggerType: "pull_request",
    executionDate: "2024-03-15T13:15:00Z",
    failureMessage: "Tests failed in suite Auth: 'should redirect after login'",
    stages: [
      { name: "Checkout", duration: 6, status: "success" },
      { name: "Install Dependencies", duration: 42, status: "success" },
      { name: "Build", duration: 115, status: "success" },
      { name: "Test", duration: 22, status: "failed" },
    ]
  },
  {
    id: "run-4027",
    workflowName: "Production Deploy",
    branch: "main",
    commitSha: "i7j8k9l",
    status: "success",
    duration: 415,
    triggerType: "push",
    executionDate: "2024-03-14T10:05:00Z",
    stages: [
      { name: "Checkout", duration: 4, status: "success" },
      { name: "Install Dependencies", duration: 46, status: "success" },
      { name: "Build", duration: 118, status: "success" },
      { name: "Test", duration: 208, status: "success" },
      { name: "Deploy", duration: 39, status: "success" },
    ]
  },
  {
    id: "run-4026",
    workflowName: "Nightly Build",
    branch: "develop",
    commitSha: "m0n1o2p",
    status: "cancelled",
    duration: 120,
    triggerType: "schedule",
    executionDate: "2024-03-14T02:00:00Z",
    stages: [
      { name: "Checkout", duration: 5, status: "success" },
      { name: "Install Dependencies", duration: 45, status: "success" },
      { name: "Build", duration: 70, status: "cancelled" },
    ]
  },
  {
    id: "run-4025",
    workflowName: "PR Checks",
    branch: "fix/header-bug",
    commitSha: "q3r4s5t",
    status: "success",
    duration: 380,
    triggerType: "pull_request",
    executionDate: "2024-03-13T16:45:00Z",
    stages: [
      { name: "Checkout", duration: 6, status: "success" },
      { name: "Install Dependencies", duration: 44, status: "success" },
      { name: "Build", duration: 122, status: "success" },
      { name: "Test", duration: 208, status: "success" },
    ]
  }
];

export const mockRecommendations = [
  {
    id: "rec-1",
    title: "Implement Dependency Caching",
    stage: "Install Dependencies",
    priority: "High",
    problem: "Dependencies are downloaded fresh on every run, taking ~45s.",
    metric: "45s average duration",
    action: "Add actions/cache for node_modules based on package-lock.json.",
    benefit: "~30s saved per run (Illustrative)",
    reviewed: false
  },
  {
    id: "rec-2",
    title: "Enable Parallel Test Execution",
    stage: "Test",
    priority: "Critical",
    problem: "Test suite runs sequentially and takes over 3.5 minutes.",
    metric: "210s average duration",
    action: "Split test jobs across 3 parallel runners or use Jest worker threads.",
    benefit: "~120s saved per run (Illustrative)",
    reviewed: false
  },
  {
    id: "rec-3",
    title: "Cache Build Artifacts",
    stage: "Build",
    priority: "Medium",
    problem: "Webpack builds assets from scratch.",
    metric: "120s average duration",
    action: "Utilize Webpack filesystem caching between pipeline runs.",
    benefit: "~40s saved per run (Illustrative)",
    reviewed: true
  }
];

export const mockMutationTests = [
  { id: "mut-1", file: "auth.js", expression: "if (user.role == 'admin')", result: "Survived", test: "shouldLogin()", duration: 1.2 },
  { id: "mut-2", file: "auth.js", expression: "if (user.role === 'admin')", result: "Killed", test: "shouldDenyAccess()", duration: 1.5 },
  { id: "mut-3", file: "math.js", expression: "return a + b", result: "Killed", test: "addsNumbers()", duration: 0.8 },
  { id: "mut-4", file: "payment.js", expression: "amount > 0", result: "Survived", test: "processPayment()", duration: 2.1 },
  { id: "mut-5", file: "payment.js", expression: "amount >= 0", result: "Killed", test: "handlesZero()", duration: 1.9 },
  { id: "mut-6", file: "api.js", expression: "timeout: 5000", result: "Timeout", test: "handlesTimeout()", duration: 5.0 }
];

export const mockStageMetrics = [
  { name: "Checkout", avgDuration: 5, failureRate: 0, runs: 50 },
  { name: "Install Dependencies", avgDuration: 45, failureRate: 2, runs: 50 },
  { name: "Build", avgDuration: 120, failureRate: 5, runs: 49 },
  { name: "Test", avgDuration: 210, failureRate: 15, runs: 45 },
  { name: "Deploy", avgDuration: 40, failureRate: 1, runs: 30 }
];

export const mockTrendData = [
  { date: 'Mon', baseline: 420, optimized: 350 },
  { date: 'Tue', baseline: 415, optimized: 345 },
  { date: 'Wed', baseline: 430, optimized: 360 },
  { date: 'Thu', baseline: 410, optimized: 330 },
  { date: 'Fri', baseline: 405, optimized: 320 },
];
