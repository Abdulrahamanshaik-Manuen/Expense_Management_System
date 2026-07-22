import React, { useState } from 'react';
import { Sparkles, Loader2, Check, Tag } from 'lucide-react';
import aiApi from '../../services/aiApi';

const SmartCategorize = ({ categories = [], onSelectCategory, compact = false }) => {
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleCategorize = async () => {
    if (!description.trim()) {
      setError('Please enter an expense description');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await aiApi.categorizeExpense(description);
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to categorize expense');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCategory = () => {
    if (result?.category && onSelectCategory) {
      const matchedCategory = categories.find(
        c => c.name.toLowerCase() === result.category.toLowerCase()
      );
      onSelectCategory(matchedCategory?._id || result.category, result);
    }
  };

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.8) return 'text-emerald-600 bg-emerald-50';
    if (confidence >= 0.6) return 'text-amber-600 bg-amber-50';
    return 'text-red-600 bg-red-50';
  };

  if (compact) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe expense..."
            className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            onKeyPress={(e) => e.key === 'Enter' && handleCategorize()}
          />
          <button
            onClick={handleCategorize}
            disabled={loading}
            className="px-3 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg text-sm font-medium hover:from-purple-500 hover:to-indigo-500 transition-all disabled:opacity-50 flex items-center gap-1"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            Categorize
          </button>
        </div>
        {error && <p className="text-red-500 text-xs">{error}</p>}
        {result && (
          <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200">
            <Tag size={14} className="text-slate-500" />
            <span className="font-medium text-sm">{result.category}</span>
            <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${getConfidenceColor(result.confidence)}`}>
              {Math.round(result.confidence * 100)}% match
            </span>
            <button
              onClick={handleSelectCategory}
              className="ml-auto px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-500"
            >
              Use
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center">
          <Sparkles className="text-white" size={20} />
        </div>
        <div>
          <h3 className="font-bold text-slate-900">Smart Expense Categorization</h3>
          <p className="text-xs text-slate-500">AI-powered category suggestion</p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Expense Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., Monthly electricity bill for office, Team lunch at restaurant, Office supplies from Staples..."
            rows={3}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
          />
        </div>

        <button
          onClick={handleCategorize}
          disabled={loading || !description.trim()}
          className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg text-sm font-medium hover:from-purple-500 hover:to-indigo-500 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles size={16} />
              Get AI Suggestion
            </>
          )}
        </button>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        )}

        {result && (
          <div className="p-4 bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag size={18} className="text-purple-600" />
                <span className="font-bold text-lg text-slate-900">{result.category}</span>
              </div>
              <span className={`px-2 py-1 rounded-full text-xs font-bold ${getConfidenceColor(result.confidence)}`}>
                {Math.round(result.confidence * 100)}% Confidence
              </span>
            </div>

            <p className="text-sm text-slate-600 italic">"{result.reasoning}"</p>

            <div className="flex gap-2">
              <button
                onClick={handleSelectCategory}
                className="flex-1 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-500 transition-all flex items-center justify-center gap-2"
              >
                <Check size={16} />
                Use This Category
              </button>
              <button
                onClick={() => setResult(null)}
                className="px-4 py-2 border border-slate-300 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-100 transition-all"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SmartCategorize;
