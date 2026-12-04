import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { pipelineService } from '../services/pipelineService';
import { Zap, CheckCircle, Info, ArrowRight } from 'lucide-react';

export default function OptimizationCenter() {
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    pipelineService.getRecommendations().then(data => {
      setRecommendations(data);
      setLoading(false);
    });
  }, []);

  const markAsReviewed = (id) => {
    setRecommendations(prev => prev.map(rec => rec.id === id ? { ...rec, reviewed: true } : rec));
  };

  const filteredRecs = recommendations.filter(rec => {
    if (filter === 'pending') return !rec.reviewed;
    if (filter === 'reviewed') return rec.reviewed;
    return true;
  });

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-600"></div></div>;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Optimization Center</h2>
          <p className="text-sm text-slate-500">AI-driven recommendations to improve pipeline performance</p>
        </div>
        <div className="flex bg-slate-200 p-1 rounded-lg">
          <button 
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${filter === 'all' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
            onClick={() => setFilter('all')}
          >All</button>
          <button 
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${filter === 'pending' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
            onClick={() => setFilter('pending')}
          >Pending</button>
          <button 
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${filter === 'reviewed' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
            onClick={() => setFilter('reviewed')}
          >Reviewed</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {filteredRecs.map(rec => (
            <Card key={rec.id} className={rec.reviewed ? 'opacity-75 bg-slate-50' : ''}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${rec.reviewed ? 'bg-slate-200 text-slate-500' : 'bg-violet-100 text-violet-600'}`}>
                      {rec.reviewed ? <CheckCircle className="w-6 h-6" /> : <Zap className="w-6 h-6" />}
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg text-slate-800 flex items-center gap-2">
                        {rec.title}
                        {rec.reviewed && <Badge variant="neutral">Reviewed</Badge>}
                      </h3>
                      <p className="text-sm text-slate-500">Affected Stage: <span className="font-medium text-slate-700">{rec.stage}</span></p>
                    </div>
                  </div>
                  <Badge variant={rec.priority === 'Critical' ? 'error' : rec.priority === 'High' ? 'warning' : 'info'}>
                    {rec.priority}
                  </Badge>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 text-sm">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="block text-slate-500 font-medium mb-1">Problem</span>
                    <span className="text-slate-700">{rec.problem}</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="block text-slate-500 font-medium mb-1">Suggested Action</span>
                    <span className="text-slate-700">{rec.action}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4 mt-4">
                  <div className="flex items-center text-sm font-medium text-violet-700 bg-violet-50 px-3 py-1.5 rounded-full">
                    <Zap className="w-4 h-4 mr-1.5" />
                    Benefit: {rec.benefit}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm">View Details <ArrowRight className="w-4 h-4 ml-1" /></Button>
                    {!rec.reviewed && (
                      <Button variant="primary" size="sm" onClick={() => markAsReviewed(rec.id)}>
                        Mark as Reviewed
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {filteredRecs.length === 0 && (
            <div className="text-center py-12 bg-white rounded-xl border border-slate-200 border-dashed">
              <Zap className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-slate-900 mb-1">No recommendations found</h3>
              <p className="text-slate-500 text-sm">You've reviewed all current optimization suggestions.</p>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="How it Works" icon={Info} />
            <CardContent className="space-y-4 text-sm text-slate-600">
              <p>
                The DevOps Optimization Engine continuously analyzes your pipeline runs to identify patterns and bottlenecks.
              </p>
              <div className="space-y-2">
                <div className="flex items-start gap-2">
                  <div className="w-5 h-5 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">1</div>
                  <p><strong>Data Collection:</strong> Metrics are gathered from every pipeline execution (duration, status, logs).</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-5 h-5 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">2</div>
                  <p><strong>Anomaly Detection:</strong> Compares current runs against baseline performance to find regressions.</p>
                </div>
                <div className="flex items-start gap-2">
                  <div className="w-5 h-5 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">3</div>
                  <p><strong>Recommendation Generation:</strong> Maps identified bottlenecks to known DevOps best practices.</p>
                </div>
              </div>
              <div className="p-3 bg-amber-50 text-amber-800 rounded-lg text-xs border border-amber-200">
                <strong>Note:</strong> Expected benefits are illustrative sample data. Real performance improvements require measured pipeline executions after implementing the suggestions.
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
