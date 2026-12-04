import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardContent } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { pipelineService } from '../services/pipelineService';
import { getApiBaseUrl } from '../services/api';
import { Save, Server, Trash2, Check, AlertCircle } from 'lucide-react';

export default function Settings() {
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const [theme, setTheme] = useState('system');
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [saveMessage, setSaveMessage] = useState(null);

  useEffect(() => {
    const savedUrl = localStorage.getItem('devops_api_url') || getApiBaseUrl();
    const savedTheme = localStorage.getItem('devops_theme') || 'system';
    setApiUrl(savedUrl);
    setTheme(savedTheme);

    pipelineService
      .getSettings(savedUrl)
      .then((remote) => {
        if (remote?.theme) setTheme(remote.theme);
        if (remote?.api_base_url && !localStorage.getItem('devops_api_url')) {
          setApiUrl(remote.api_base_url);
        }
      })
      .catch(() => {
        // Keep local preferences when backend is offline
      });
  }, []);

  const handleSave = async () => {
    setSaveMessage(null);
    const cleanedUrl = apiUrl.trim().replace(/\/+$/, '');
    localStorage.setItem('devops_api_url', cleanedUrl);
    localStorage.setItem('devops_theme', theme);
    setApiUrl(cleanedUrl);

    setIsSaving(true);
    try {
      await pipelineService.updateSettings(
        { api_base_url: cleanedUrl, theme },
        cleanedUrl
      );
      setSaveMessage({ success: true, message: 'Settings saved to backend and browser preferences.' });
    } catch (err) {
      setSaveMessage({
        success: false,
        message: `Saved locally, but could not sync to backend: ${err.message}`,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);

    try {
      const res = await pipelineService.getHealth(apiUrl.trim());
      setTestResult({
        success: res.status === 'healthy',
        message: `Connected to backend API (database: ${res.database}).`,
      });
    } catch (err) {
      setTestResult({
        success: false,
        message: err.message || 'Connection failed. Backend server is unreachable.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleResetData = async () => {
    if (confirm('Are you sure you want to reset dashboard preferences to defaults?')) {
      const defaultUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
      localStorage.removeItem('devops_api_url');
      localStorage.removeItem('devops_theme');
      setApiUrl(defaultUrl);
      setTheme('system');
      setTestResult(null);
      try {
        await pipelineService.updateSettings(
          { api_base_url: defaultUrl, theme: 'system' },
          defaultUrl
        );
      } catch {
        // Ignore backend error on local reset
      }
      setSaveMessage({ success: true, message: 'Preferences reset to default.' });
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
          <div className="p-4 bg-blue-50 text-blue-800 rounded-lg text-sm border border-blue-200 flex items-start gap-3">
            <Server className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <strong>Live Flask + MySQL Backend</strong>
              <p className="mt-1">This dashboard fetches and persists pipeline metrics using the Python Flask REST API configured below.</p>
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

      {saveMessage && (
        <div className={`p-3 rounded-lg text-sm flex items-center gap-2 border ${saveMessage.success ? 'bg-green-50 text-green-700 border-green-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
          {saveMessage.success ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {saveMessage.message}
        </div>
      )}

      <div className="flex items-center justify-between pt-4">
        <Button variant="danger" icon={Trash2} onClick={handleResetData}>
          Reset Defaults
        </Button>
        <Button variant="primary" icon={Save} onClick={handleSave} disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save Settings'}
        </Button>
      </div>
    </div>
  );
}
