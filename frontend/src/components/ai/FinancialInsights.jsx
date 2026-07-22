import React, { useState } from 'react';
import { MessageSquare, Loader2, Send, TrendingUp, PieChart, DollarSign, Calendar } from 'lucide-react';
import aiApi from '../../services/aiApi';

const SUGGESTED_QUESTIONS = [
  { icon: DollarSign, text: 'How much did we spend this month?', query: 'How much did we spend this month?' },
  { icon: PieChart, text: 'What are our top expense categories?', query: 'What are our top expense categories by spending?' },
  { icon: TrendingUp, text: 'Show spending trends', query: 'Show me spending trends and patterns' },
  { icon: Calendar, text: 'Compare this month vs last month', query: 'Compare expenses this month versus last month' },
];

const FinancialInsights = ({ dateRange = {} }) => {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Hello! I\'m your financial insights assistant. Ask me questions about your expenses, spending patterns, or financial trends. Try one of the suggested questions below!',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSend = async (query = question) => {
    if (!query.trim()) return;

    const userMessage = { role: 'user', content: query };
    setMessages((prev) => [...prev, userMessage]);
    setQuestion('');
    setLoading(true);
    setError('');

    try {
      const data = await aiApi.getFinancialInsights(query, dateRange);
      const assistantMessage = {
        role: 'assistant',
        content: data.insight,
        summary: data.summary,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to get insights');
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestedQuestion = (q) => {
    handleSend(q);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
          <MessageSquare className="text-white" size={20} />
        </div>
        <div>
          <h3 className="font-bold text-slate-900">Financial Insights</h3>
          <p className="text-xs text-slate-500">Ask questions about your financial data</p>
        </div>
      </div>

      {/* Chat Messages */}
      <div className="h-80 overflow-y-auto mb-4 space-y-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] p-3 rounded-xl text-sm ${
                msg.role === 'user'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
              {msg.summary && (
                <div className="mt-3 pt-3 border-t border-slate-200">
                  <p className="text-xs font-semibold text-slate-500 mb-2">Summary Data</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-slate-50 p-2 rounded">
                      <p className="text-slate-500">Total Expenses</p>
                      <p className="font-bold">${msg.summary.totalExpenses?.toFixed(2) || '0.00'}</p>
                    </div>
                    <div className="bg-slate-50 p-2 rounded">
                      <p className="text-slate-500">Expense Count</p>
                      <p className="font-bold">{msg.summary.expenseCount || 0}</p>
                    </div>
                  </div>
                  {msg.summary.byCategory?.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs text-slate-500 mb-1">By Category</p>
                      <div className="space-y-1">
                        {msg.summary.byCategory.slice(0, 5).map((cat, i) => (
                          <div key={i} className="flex justify-between text-xs">
                            <span>{cat.name}</span>
                            <span className="font-medium">${cat.amount?.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 p-3 rounded-xl">
              <div className="flex items-center gap-2 text-slate-500">
                <Loader2 size={16} className="animate-spin" />
                <span className="text-sm">Analyzing your data...</span>
              </div>
            </div>
          </div>
        )}
        {error && (
          <div className="flex justify-center">
            <div className="bg-red-50 border border-red-200 p-3 rounded-xl text-red-600 text-sm">
              {error}
            </div>
          </div>
        )}
      </div>

      {/* Suggested Questions */}
      {messages.length === 1 && (
        <div className="mb-4">
          <p className="text-xs text-slate-500 mb-2 font-medium">Suggested Questions</p>
          <div className="grid grid-cols-2 gap-2">
            {SUGGESTED_QUESTIONS.map((sq, idx) => (
              <button
                key={idx}
                onClick={() => handleSuggestedQuestion(sq.query)}
                className="flex items-center gap-2 p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 hover:bg-slate-100 transition-all text-left"
              >
                <sq.icon size={14} className="text-blue-600 shrink-0" />
                {sq.text}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Ask about your expenses..."
          className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={loading}
        />
        <button
          onClick={() => handleSend()}
          disabled={loading || !question.trim()}
          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-500 hover:to-indigo-500 transition-all disabled:opacity-50 flex items-center gap-2"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
};

export default FinancialInsights;
