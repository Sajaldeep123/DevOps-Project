import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Save, Server, Trash2, Check, AlertCircle } from 'lucide-react';

export default function Settings() {
  const [apiUrl, setApiUrl] = useState('');
  const [theme, setTheme] = useState('system');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    const savedUrl = localStorage.getItem('devops_api_url') || 'http://localhost:5000/api';
    const savedTheme = localStorage.getItem('devops_theme') || 'system';
    setApiUrl(savedUrl);
    setTheme(savedTheme);
  }, []);

  const handleSave = () => {
    localStorage.setItem('devops_api_url', apiUrl);
    localStorage.setItem('devops_theme', theme);
    // Add a simple toast/notification logic here if needed
    alert('Settings saved successfully!');
  };

  const handleTestConnection = () => {
    setIsTesting(true);
    setTestResult(null);
    
    // Simulate backend ping
    setTimeout(() => {
      setIsTesting(false);
      // For demo purposes, we'll pretend it fails unless it's exactly the mocked string
      if (apiUrl.includes('localhost') || apiUrl.includes('127.0.0.1')) {
        setTestResult({ success: true, message: 'Successfully connected to backend API.' });
      } else {
        setTestResult({ success: false, message: 'Connection timeout. Backend server is unreachable.' });
      }
    }, 1500);
  };

  const handleResetData = () => {
    if (confirm('Are you sure you want to reset all local dashboard preferences? This will not affect the backend.')) {
      localStorage.removeItem('devops_api_url');
      localStorage.removeItem('devops_theme');
      setApiUrl('http://localhost:5000/api');
      setTheme('system');
      alert('Preferences reset to default.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl animate-in fade-in duration-500">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">Settings</h2>
        <p className="text-sm text-slate-500">Configure dashboard preferences and backend integration.</p>
      </div>

      <Card>
        <CardHeader title="Backend API Configuration" subtitle="Set up connection to the Python Flask backend" />
        <CardContent className="space-y-6">
          <div className="p-4 bg-amber-50 text-amber-800 rounded-lg text-sm border border-amber-200 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <strong>Frontend Only Mode</strong>
              <p className="mt-1">This dashboard is currently running in frontend-only mode using mock data. Configure the API Base URL below when your Python Flask backend is ready.</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">API Base URL</label>
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Server className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:outline-none"
                    placeholder="e.g. http://localhost:5000/api"
                  />
                </div>
                <Button 
                  variant="secondary" 
                  onClick={handleTestConnection}
                  disabled={isTesting}
                >
                  {isTesting ? 'Testing...' : 'Test Connection'}
                </Button>
              </div>
              <p className="text-xs text-slate-500 mt-2">The root URL where the frontend will send REST API requests.</p>
            </div>

            {testResult && (
              <div className={`p-3 rounded-lg text-sm flex items-center gap-2 border ${testResult.success ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                {testResult.success ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                {testResult.message}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader title="Display Preferences" />
        <CardContent className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-3">Theme</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="radio" 
                  name="theme" 
                  value="light"
                  checked={theme === 'light'}
                  onChange={() => setTheme('light')}
                  className="text-violet-600 focus:ring-violet-500"
                />
                <span className="text-sm text-slate-700">Light</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="radio" 
                  name="theme" 
                  value="dark"
                  checked={theme === 'dark'}
                  onChange={() => setTheme('dark')}
                  className="text-violet-600 focus:ring-violet-500"
                />
                <span className="text-sm text-slate-700">Dark (Coming Soon)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="radio" 
                  name="theme" 
                  value="system"
                  checked={theme === 'system'}
                  onChange={() => setTheme('system')}
                  className="text-violet-600 focus:ring-violet-500"
                />
                <span className="text-sm text-slate-700">System Match</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between pt-4">
        <Button variant="danger" icon={Trash2} onClick={handleResetData}>
          Reset Defaults
        </Button>
        <Button variant="primary" icon={Save} onClick={handleSave}>
          Save Settings
        </Button>
      </div>
    </div>
  );
}
