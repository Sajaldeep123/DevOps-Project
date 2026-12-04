import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import Overview from './pages/Overview';
import PipelineRuns from './pages/PipelineRuns';
import StageAnalytics from './pages/StageAnalytics';
import OptimizationCenter from './pages/OptimizationCenter';
import MutationTesting from './pages/MutationTesting';
import PerformanceComparison from './pages/PerformanceComparison';
import Settings from './pages/Settings';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<Overview />} />
          <Route path="runs" element={<PipelineRuns />} />
          <Route path="analytics" element={<StageAnalytics />} />
          <Route path="optimization" element={<OptimizationCenter />} />
          <Route path="mutation" element={<MutationTesting />} />
          <Route path="comparison" element={<PerformanceComparison />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
