import React, { useState, useEffect } from 'react';
import { Sparkles, Tag, FileText, MessageSquare, ShoppingBag, Brain, Zap, Settings } from 'lucide-react';
import API from '../services/api';
import { SmartCategorize, InvoiceAnalyzer, FinancialInsights, PurchaseEvaluator } from '../components/ai';

const TABS = [
  { id: 'categorize', label: 'Smart Categorize', icon: Tag, color: 'purple' },
  { id: 'invoice', label: 'Invoice Analyzer', icon: FileText, color: 'emerald' },
  { id: 'insights', label: 'Financial Insights', icon: MessageSquare, color: 'blue' },
  { id: 'evaluate', label: 'Purchase Evaluator', icon: ShoppingBag, color: 'amber' },
];

const AIDashboard = () => {
  const [activeTab, setActiveTab] = useState('categorize');
  const [categories, setCategories] = useState([]);
  const [purchaseRequests, setPurchaseRequests] = useState([]);
  const [companyProfiles, setCompanyProfiles] = useState([]);
  const [dateRange, setDateRange] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [catRes, prRes, settingsRes] = await Promise.all([
        API.get('/expense-categories'),
        API.get('/purchase-requests'),
        API.get('/settings'),
      ]);
      setCategories(catRes.data);
      setPurchaseRequests(prRes.data);
      setCompanyProfiles(settingsRes.data);
    } catch (err) {
      console.error('Error fetching AI data:', err);
    } finally {
      setLoading(false);
    }
  };

  const activeCompanyId = localStorage.getItem('selectedCompanyId');
  const activeCompany = companyProfiles.find(p => p._id === activeCompanyId) || companyProfiles[0];

  const handleCategorySelect = (categoryId, aiResult) => {
    console.log('Selected category:', categoryId, aiResult);
  };

  const handleInvoiceExtract = (data) => {
    console.log('Extracted invoice data:', data);
  };

  const handlePurchaseEvaluate = (result) => {
    console.log('Purchase evaluation result:', result);
  };

  const getColorClasses = (color) => {
    const colors = {
      purple: 'bg-purple-600 text-white border-purple-700',
      emerald: 'bg-emerald-600 text-white border-emerald-700',
      blue: 'bg-blue-600 text-white border-blue-700',
      amber: 'bg-amber-600 text-white border-amber-700',
    };
    return colors[color] || colors.blue;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-gradient-to-br from-purple-600 via-indigo-600 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-purple-500/30">
            <Brain className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">AI Assistant</h1>
            <p className="text-sm text-slate-500">Powered by advanced AI for smart financial management</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-xl">
          <Zap className="text-purple-600" size={18} />
          <span className="text-sm font-medium text-purple-700">
            {activeCompany?.name || 'All Companies'}
          </span>
        </div>
      </div>

      {/* Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`p-4 rounded-xl border-2 transition-all duration-200 ${
              activeTab === tab.id
                ? `${getColorClasses(tab.color)} shadow-lg scale-[1.02]`
                : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-md'
            }`}
          >
            <tab.icon size={24} className={activeTab === tab.id ? 'text-white' : `text-${tab.color}-600`} />
            <p className={`mt-2 font-semibold ${activeTab === tab.id ? 'text-white' : 'text-slate-900'}`}>
              {tab.label}
            </p>
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Main Feature */}
        <div>
          {activeTab === 'categorize' && (
            <SmartCategorize
              categories={categories}
              onSelectCategory={handleCategorySelect}
            />
          )}
          {activeTab === 'invoice' && (
            <InvoiceAnalyzer onExtractData={handleInvoiceExtract} />
          )}
          {activeTab === 'insights' && (
            <FinancialInsights dateRange={dateRange} />
          )}
          {activeTab === 'evaluate' && (
            <PurchaseEvaluator
              purchaseRequests={purchaseRequests}
              onEvaluate={handlePurchaseEvaluate}
            />
          )}
        </div>

        {/* Side Panel - Quick Actions & Tips */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center">
                <Sparkles className="text-slate-600" size={16} />
              </div>
              <h3 className="font-bold text-slate-900">Quick Actions</h3>
            </div>
            <div className="space-y-2">
              <button
                onClick={() => setActiveTab('categorize')}
                className="w-full text-left p-3 rounded-lg bg-purple-50 hover:bg-purple-100 transition-colors flex items-center gap-3"
              >
                <Tag size={16} className="text-purple-600" />
                <span className="text-sm font-medium text-purple-700">Quick categorize expense</span>
              </button>
              <button
                onClick={() => setActiveTab('invoice')}
                className="w-full text-left p-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 transition-colors flex items-center gap-3"
              >
                <FileText size={16} className="text-emerald-600" />
                <span className="text-sm font-medium text-emerald-700">Extract from invoice</span>
              </button>
              <button
                onClick={() => setActiveTab('insights')}
                className="w-full text-left p-3 rounded-lg bg-blue-50 hover:bg-blue-100 transition-colors flex items-center gap-3"
              >
                <MessageSquare size={16} className="text-blue-600" />
                <span className="text-sm font-medium text-blue-700">Ask about spending</span>
              </button>
              <button
                onClick={() => setActiveTab('evaluate')}
                className="w-full text-left p-3 rounded-lg bg-amber-50 hover:bg-amber-100 transition-colors flex items-center gap-3"
              >
                <ShoppingBag size={16} className="text-amber-600" />
                <span className="text-sm font-medium text-amber-700">Evaluate purchase</span>
              </button>
            </div>
          </div>

          {/* Tips */}
          <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl border border-slate-200 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                <Brain className="text-indigo-600" size={16} />
              </div>
              <h3 className="font-bold text-slate-900">AI Tips</h3>
            </div>
            <ul className="space-y-3 text-sm text-slate-600">
              <li className="flex items-start gap-2">
                <span className="text-indigo-600 mt-0.5">💡</span>
                <span>Be specific with expense descriptions for better categorization accuracy</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-indigo-600 mt-0.5">💡</span>
                <span>Paste complete invoice text for best extraction results</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-indigo-600 mt-0.5">💡</span>
                <span>Try asking follow-up questions in the insights chat</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-indigo-600 mt-0.5">💡</span>
                <span>AI suggestions are recommendations only - review before final decisions</span>
              </li>
            </ul>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
              <p className="text-2xl font-bold text-purple-600">{categories.length}</p>
              <p className="text-xs text-slate-500">Expense Categories</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
              <p className="text-2xl font-bold text-emerald-600">{purchaseRequests.length}</p>
              <p className="text-xs text-slate-500">Purchase Requests</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIDashboard;
