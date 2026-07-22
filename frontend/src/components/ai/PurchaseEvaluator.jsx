import React, { useState, useEffect } from 'react';
import { ShoppingBag, Loader2, CheckCircle, XCircle, AlertTriangle, Lightbulb } from 'lucide-react';
import aiApi from '../../services/aiApi';
import API from '../../services/api';

const PurchaseEvaluator = ({ purchaseRequests = [], onEvaluate }) => {
  const [selectedRequest, setSelectedRequest] = useState('');
  const [customMode, setCustomMode] = useState(false);
  const [customDetails, setCustomDetails] = useState({
    description: '',
    amount: '',
    requestedBy: '',
    department: '',
    urgency: 'Normal',
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleEvaluate = async () => {
    if (customMode) {
      if (!customDetails.description.trim() || !customDetails.amount) {
        setError('Please fill in description and amount');
        return;
      }
    } else if (!selectedRequest) {
      setError('Please select a purchase request');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await aiApi.evaluatePurchaseRequest(
        customMode ? null : selectedRequest,
        customMode ? { ...customDetails, amount: parseFloat(customDetails.amount) } : null
      );
      setResult(data);
      if (onEvaluate) onEvaluate(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to evaluate purchase request');
    } finally {
      setLoading(false);
    }
  };

  const getRecommendationIcon = (rec) => {
    switch (rec) {
      case 'APPROVE':
        return <CheckCircle className="text-emerald-600" size={24} />;
      case 'REJECT':
        return <XCircle className="text-red-600" size={24} />;
      default:
        return <AlertTriangle className="text-amber-600" size={24} />;
    }
  };

  const getRecommendationStyle = (rec) => {
    switch (rec) {
      case 'APPROVE':
        return 'bg-emerald-50 border-emerald-200 text-emerald-800';
      case 'REJECT':
        return 'bg-red-50 border-red-200 text-red-800';
      default:
        return 'bg-amber-50 border-amber-200 text-amber-800';
    }
  };

  const getRiskStyle = (risk) => {
    switch (risk) {
      case 'LOW':
        return 'bg-emerald-100 text-emerald-800';
      case 'HIGH':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-amber-100 text-amber-800';
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center">
          <ShoppingBag className="text-white" size={20} />
        </div>
        <div>
          <h3 className="font-bold text-slate-900">Purchase Request Evaluator</h3>
          <p className="text-xs text-slate-500">AI-powered approval suggestions</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Mode Toggle */}
        <div className="flex gap-2">
          <button
            onClick={() => { setCustomMode(false); setResult(null); }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
              !customMode ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            Evaluate Existing
          </button>
          <button
            onClick={() => { setCustomMode(true); setResult(null); }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
              customMode ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            Custom Request
          </button>
        </div>

        {/* Request Selection */}
        {!customMode ? (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Select Purchase Request
            </label>
            <select
              value={selectedRequest}
              onChange={(e) => { setSelectedRequest(e.target.value); setResult(null); }}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="">Select a request...</option>
              {purchaseRequests.map((pr) => (
                <option key={pr._id} value={pr._id}>
                  {pr.description?.substring(0, 50) || 'Untitled'} - ₹{pr.totalAmount?.toFixed(2) || '0.00'}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
              <textarea
                value={customDetails.description}
                onChange={(e) => setCustomDetails({ ...customDetails, description: e.target.value })}
                placeholder="Describe the purchase request..."
                rows={2}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  value={customDetails.amount}
                  onChange={(e) => setCustomDetails({ ...customDetails, amount: e.target.value })}
                  placeholder="0.00"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Urgency</label>
                <select
                  value={customDetails.urgency}
                  onChange={(e) => setCustomDetails({ ...customDetails, urgency: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Requested By</label>
                <input
                  type="text"
                  value={customDetails.requestedBy}
                  onChange={(e) => setCustomDetails({ ...customDetails, requestedBy: e.target.value })}
                  placeholder="Name"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Department</label>
                <input
                  type="text"
                  value={customDetails.department}
                  onChange={(e) => setCustomDetails({ ...customDetails, department: e.target.value })}
                  placeholder="Department"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
          </div>
        )}

        <button
          onClick={handleEvaluate}
          disabled={loading}
          className="w-full py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 text-white rounded-lg text-sm font-medium hover:from-amber-500 hover:to-orange-500 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Evaluating...
            </>
          ) : (
            <>
              <Lightbulb size={16} />
              Get AI Recommendation
            </>
          )}
        </button>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        )}

        {result && (
          <div className="space-y-4">
            {/* Recommendation Header */}
            <div className={`p-4 rounded-xl border-2 ${getRecommendationStyle(result.recommendation)}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {getRecommendationIcon(result.recommendation)}
                  <div>
                    <p className="text-xs font-medium opacity-75">AI Recommendation</p>
                    <p className="text-xl font-bold">{result.recommendation}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs opacity-75">Confidence</p>
                  <p className="text-lg font-bold">{Math.round(result.confidence * 100)}%</p>
                </div>
              </div>
            </div>

            {/* Risk Level */}
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <span className="text-sm text-slate-600">Risk Level</span>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${getRiskStyle(result.riskLevel)}`}>
                {result.riskLevel}
              </span>
            </div>

            {/* Reasons */}
            {result.reasons?.length > 0 && (
              <div>
                <p className="text-sm font-medium text-slate-700 mb-2">Reasons</p>
                <ul className="space-y-1">
                  {result.reasons.map((reason, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className="text-slate-400 mt-0.5">•</span>
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Alternative Suggestions */}
            {result.alternativeSuggestions?.length > 0 && (
              <div>
                <p className="text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                  <Lightbulb size={14} className="text-amber-600" />
                  Alternative Suggestions
                </p>
                <ul className="space-y-1">
                  {result.alternativeSuggestions.map((suggestion, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-slate-600 bg-amber-50 p-2 rounded-lg">
                      <span className="text-amber-600 mt-0.5">💡</span>
                      {suggestion}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PurchaseEvaluator;
