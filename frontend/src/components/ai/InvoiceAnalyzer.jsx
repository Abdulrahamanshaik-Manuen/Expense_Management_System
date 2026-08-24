import React, { useState, useRef } from 'react';
import { FileText, Loader2, Upload, X, Copy, Check, Download } from 'lucide-react';
import aiApi from '../../services/aiApi';

const InvoiceAnalyzer = ({ onExtractData }) => {
  const [invoiceText, setInvoiceText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const handleAnalyze = async () => {
    if (!invoiceText.trim()) {
      setError('Please enter or paste invoice text');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await aiApi.analyzeInvoice(invoiceText);
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to analyze invoice');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyJSON = () => {
    navigator.clipboard.writeText(JSON.stringify(result, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUseData = () => {
    if (result && onExtractData) {
      onExtractData(result);
    }
  };

  const handleClear = () => {
    setInvoiceText('');
    setResult(null);
    setError('');
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center">
          <FileText className="text-white" size={20} />
        </div>
        <div>
          <h3 className="font-bold text-slate-900">Invoice Data Extraction</h3>
          <p className="text-xs text-slate-500">Extract structured data from invoice text</p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Invoice Text
          </label>
          <textarea
            value={invoiceText}
            onChange={(e) => setInvoiceText(e.target.value)}
            placeholder="Paste the invoice text or content here. The AI will extract:
- Vendor name
- Invoice number
- Date
- Amount
- Line items
- Other relevant data"
            rows={8}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none font-mono"
          />
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleAnalyze}
            disabled={loading || !invoiceText.trim()}
            className="flex-1 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-lg text-sm font-medium hover:from-emerald-500 hover:to-teal-500 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Extracting...
              </>
            ) : (
              <>
                <Upload size={16} />
                Analyze Invoice
              </>
            )}
          </button>
          <button
            onClick={handleClear}
            className="px-4 py-2.5 border border-slate-300 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-100 transition-all flex items-center gap-2"
          >
            <X size={16} />
            Clear
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div className="p-4 bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-xl">
              <h4 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                <Check size={16} className="text-emerald-600" />
                Extracted Data
              </h4>
              
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <p className="text-slate-500 text-xs">Vendor</p>
                  <p className="font-semibold text-slate-900">{result.vendorName || 'N/A'}</p>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <p className="text-slate-500 text-xs">Invoice Number</p>
                  <p className="font-semibold text-slate-900">{result.invoiceNumber || 'N/A'}</p>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <p className="text-slate-500 text-xs">Date</p>
                  <p className="font-semibold text-slate-900">{result.date || 'N/A'}</p>
                </div>
                <div className="bg-white p-3 rounded-lg border border-slate-200">
                  <p className="text-slate-500 text-xs">Amount</p>
                  <p className="font-semibold text-slate-900">
                    ₹{result.amount?.toFixed(2) || '0.00'} {result.currency || 'INR'}
                  </p>
                </div>
              </div>

              {result.items && result.items.length > 0 && (
                <div className="mt-4">
                  <p className="text-slate-500 text-xs mb-2">Line Items</p>
                  <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="text-left p-2 font-semibold">Description</th>
                          <th className="text-right p-2 font-semibold">Qty</th>
                          <th className="text-right p-2 font-semibold">Price</th>
                          <th className="text-right p-2 font-semibold">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.items.map((item, idx) => (
                          <tr key={idx} className="border-t border-slate-100">
                            <td className="p-2">{item.description}</td>
                            <td className="p-2 text-right">{item.quantity}</td>
                            <td className="p-2 text-right">₹{item.unitPrice?.toFixed(2)}</td>
                            <td className="p-2 text-right">₹{item.total?.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {result.rawData && (
                <div className="mt-4">
                  <p className="text-slate-500 text-xs mb-1">Raw Data</p>
                  <p className="text-xs text-slate-600 bg-white p-2 rounded border border-slate-200">
                    {result.rawData.substring(0, 200)}...
                  </p>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleUseData}
                className="flex-1 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-500 transition-all flex items-center justify-center gap-2"
              >
                <Download size={16} />
                Use This Data
              </button>
              <button
                onClick={handleCopyJSON}
                className="px-4 py-2 border border-slate-300 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-100 transition-all flex items-center gap-2"
              >
                {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                {copied ? 'Copied!' : 'Copy JSON'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default InvoiceAnalyzer;
