/**
 * AI Document Assistant Component
 * Natural language document generation for quotations and invoices
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Bot, 
  Loader2, 
  FileText, 
  Receipt, 
  Sparkles,
  X,
  Check,
  AlertCircle,
  Edit3,
  Plus,
  Minus,
  Save,
  Download,
  Mail,
  RefreshCw,
  MessageSquare,
  Eye,
  CheckCircle
} from 'lucide-react';
import aiApi from '../../services/aiApi';
import API from '../../services/api';
import { capturePreviewAsPDF } from '../../utils/capturePreviewAsPDF';

const DocumentAssistant = ({ onDocumentGenerated, initialType = 'quotation' }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [documentType, setDocumentType] = useState(initialType);
  const [generatedDocument, setGeneratedDocument] = useState(null);
  const [savedDocumentId, setSavedDocumentId] = useState(null);
  const [editingField, setEditingField] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [previewRef, setPreviewRef] = useState(null);
  const messagesEndRef = useRef(null);

  const [suggestions, setSuggestions] = useState([
    'Create quotation for a customer with 50 items',
    'Generate invoice for a customer',
    'Add transport charges of ₹2000',
    'Apply 10% discount on this quotation',
    'Use premium template',
    'Change payment terms to 50% advance',
  ]);

  useEffect(() => {
    const fetchSuggestions = async () => {
      try {
        const result = await aiApi.getDocumentSuggestions();
        if (result && result.success && result.suggestions) {
           setSuggestions(result.suggestions);
        }
      } catch (err) {
        console.error('Failed to fetch suggestions:', err);
      }
    };

    // Initialize with a simple welcome message
    if (messages.length === 0) {
      setMessages([{
        role: 'assistant',
        content: `Hello! I'm your AI Document Assistant. I can help you create and edit quotations and invoices using simple natural language.\n\nJust tell me what you need, or pick one of the suggestions below to get started.`,
        timestamp: new Date(),
      }]);
      fetchSuggestions();
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = { role: 'user', content: input.trim(), timestamp: new Date() };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const result = await aiApi.generateDocument(input, documentType);

      if (result.success) {
        setGeneratedDocument(result.document);
        setShowPreview(true);

        const assistantMessage = {
          role: 'assistant',
          content: `I've created a ${documentType} based on your request!

📄 **Document Summary:**
- Customer: ${result.document.customer.name}
- Items: ${result.document.items.length} item(s)
- Total: ₹${result.document.totalAmount}
- Template: ${result.document.template}

You can:
• Click "Edit" to modify any field
• Click "Save" to save to database
• Ask me to make changes like "increase discount to 10%"

What would you like to do next?`,
          timestamp: new Date(),
          document: result.document,
        };
        setMessages(prev => [...prev, assistantMessage]);
      } else {
        const errorMessage = {
          role: 'assistant',
          content: `I couldn't generate the document. ${result.error || 'Please try rephrasing your request.'}`,
          timestamp: new Date(),
          isError: true,
        };
        setMessages(prev => [...prev, errorMessage]);
      }
    } catch (error) {
      const errorMessage = {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date(),
        isError: true,
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestionClick = (suggestion) => {
    setInput(suggestion);
  };

  const handleFieldEdit = (field, value) => {
    const updated = { ...generatedDocument };
    
    // Handle nested fields
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      updated[parent] = { ...updated[parent], [child]: value };
    } else if (field === 'items') {
      // Items are handled separately
      updated.items = value;
    } else {
      updated[field] = value;
    }

    // Recalculate totals
    const calculated = calculateTotals(updated);
    setGeneratedDocument(calculated);
    setEditingField(null);
  };

  const calculateTotals = (doc) => {
    let subtotal = 0;
    let totalDiscount = 0;
    let totalTax = 0;

    const items = doc.items.map(item => {
      const qty = item.quantity || 1;
      const price = item.price || 0;
      const discount = item.discount || 0;
      const taxRate = item.gstRate || 18;

      const baseAmount = qty * price;
      const discountAmount = baseAmount * (discount / 100);
      const afterDiscount = baseAmount - discountAmount;
      const taxAmount = afterDiscount * (taxRate / 100);
      const itemTotal = afterDiscount + taxAmount;

      subtotal += baseAmount;
      totalDiscount += discountAmount;
      totalTax += taxAmount;

      return { ...item, baseAmount, discountAmount, taxAmount, itemTotal };
    });

    const taxableAmount = subtotal - totalDiscount;
    const additionalCharges = doc.additionalCharges || { delivery: 0, packing: 0, other: 0 };
    const additionalTotal = additionalCharges.delivery + additionalCharges.packing + additionalCharges.other;
    const grandTotal = taxableAmount + totalTax + additionalTotal;

    return {
      ...doc,
      items,
      subtotal: subtotal.toFixed(2),
      discountAmount: totalDiscount.toFixed(2),
      taxableAmount: taxableAmount.toFixed(2),
      taxAmount: totalTax.toFixed(2),
      totalAmount: grandTotal.toFixed(2),
      amountDue: grandTotal.toFixed(2),
      taxBreakdown: {
        cgst: (totalTax / 2).toFixed(2),
        sgst: (totalTax / 2).toFixed(2),
        igst: '0.00',
      },
    };
  };

  const handleEditPrompt = async (editPrompt) => {
    setLoading(true);
    try {
      const result = await aiApi.editDocument(
        generatedDocument._id || 'new',
        editPrompt,
        documentType
      );

      if (result.success) {
        setGeneratedDocument(result.document);
        
        const assistantMessage = {
          role: 'assistant',
          content: `Done! I've updated the ${documentType} based on your request.

📄 **Updated Summary:**
- Customer: ${result.document.customer.name}
- Items: ${result.document.items.length} item(s)
- Total: ₹${result.document.totalAmount}

Is there anything else you'd like to change?`,
          timestamp: new Date(),
          document: result.document,
        };
        setMessages(prev => [...prev, assistantMessage]);
      }
    } catch (error) {
      // For new documents, try to parse the edit locally
      const updated = applyLocalEdit(generatedDocument, editPrompt);
      if (updated) {
        setGeneratedDocument(updated);
        const assistantMessage = {
          role: 'assistant',
          content: `I've applied your changes! Total is now ₹${updated.totalAmount}.`,
          timestamp: new Date(),
          document: updated,
        };
        setMessages(prev => [...prev, assistantMessage]);
      }
    } finally {
      setLoading(false);
    }
  };

  const applyLocalEdit = (doc, editPrompt) => {
    const lowerPrompt = editPrompt.toLowerCase();
    let updated = { ...doc };

    // Parse quantity changes
    const qtyMatch = lowerPrompt.match(/(\w+)\s+quantity\s+to\s+(\d+)/);
    if (qtyMatch) {
      const itemName = qtyMatch[1];
      const newQty = parseInt(qtyMatch[2]);
      updated.items = updated.items.map(item => {
        if (item.name.toLowerCase().includes(itemName)) {
          return { ...item, quantity: newQty };
        }
        return item;
      });
    }

    // Parse discount changes
    const discountMatch = lowerPrompt.match(/(?:discount|discount\s+to)\s+(\d+)(?:%|percent)?/);
    if (discountMatch) {
      const newDiscount = parseInt(discountMatch[1]);
      if (lowerPrompt.includes('all') || lowerPrompt.includes('overall')) {
        updated.items = updated.items.map(item => ({ ...item, discount: newDiscount }));
      } else {
        // Apply to last item or first item
        updated.items = updated.items.map((item, i) => {
          if (i === updated.items.length - 1) {
            return { ...item, discount: newDiscount };
          }
          return item;
        });
      }
    }

    // Parse GST changes
    const gstMatch = lowerPrompt.match(/gst\s+(?:to\s+)?(\d+)/);
    if (gstMatch) {
      const newGst = parseInt(gstMatch[1]);
      updated.items = updated.items.map(item => ({ ...item, gstRate: newGst }));
    }

    // Parse add item
    if (lowerPrompt.includes('add') && (lowerPrompt.includes('item') || lowerPrompt.includes('product'))) {
      // This would need more complex parsing - simplified for now
    }

    // Parse remove item
    const removeMatch = lowerPrompt.match(/remove\s+(?:item\s+)?(.+?)(?:\s+|$)/);
    if (removeMatch) {
      const itemToRemove = removeMatch[1];
      updated.items = updated.items.filter(item => 
        !item.name.toLowerCase().includes(itemToRemove)
      );
    }

    return calculateTotals(updated);
  };

  const addItem = () => {
    const newItem = {
      name: '',
      quantity: 1,
      price: 0,
      discount: 0,
      gstRate: 18,
    };
    const updated = { ...generatedDocument, items: [...(generatedDocument.items || []), newItem] };
    setGeneratedDocument(updated);
  };

  const removeItem = (index) => {
    const updated = {
      ...generatedDocument,
      items: generatedDocument.items.filter((_, i) => i !== index),
    };
    setGeneratedDocument(calculateTotals(updated));
  };

  const updateItem = (index, field, value) => {
    const updated = {
      ...generatedDocument,
      items: generatedDocument.items.map((item, i) => {
        if (i === index) {
          return { ...item, [field]: value };
        }
        return item;
      }),
    };
    setGeneratedDocument(calculateTotals(updated));
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(amount || 0);
  };

  const handleSave = () => {
    if (onDocumentGenerated) {
      onDocumentGenerated(generatedDocument, documentType);
    }
    alert('Document ready to save! In a full implementation, this would save to the database.');
  };

  const handleDownload = () => {
    setDownloading(true);
    setTimeout(() => {
      setDownloading(false);
      alert('Document download initiated! (In a full implementation, this will generate and download a PDF)');
    }, 1000);
  };

  const handleMail = async () => {
    if (!generatedDocument) return;
    
    const userMessage = { role: 'user', content: 'Draft an email for this document.', timestamp: new Date() };
    setMessages(prev => [...prev, userMessage]);
    
    setLoading(true);
    try {
      const typeStr = documentType === 'invoice' ? 'Invoice' : 'Quotation';
      const amount = generatedDocument.totalAmount || '0.00';
      const customerName = generatedDocument.customer?.name || 'Customer';
      
      setTimeout(() => {
        const assistantMessage = {
          role: 'assistant',
          content: `Here is a draft email you can use:\n\n**Subject:** Your ${typeStr} from our Company\n\n**Body:**\nDear ${customerName},\n\nPlease find your ${typeStr} attached. The total amount is ₹${amount}.\n\nLet us know if you have any questions.\n\nBest regards,\nYour Team`,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, assistantMessage]);
        setLoading(false);
      }, 1200);
    } catch(e) {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-900">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-6 py-4 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="font-bold text-lg">AI Document Assistant</h2>
              <p className="text-emerald-100 text-xs">Create documents with natural language</p>
            </div>
          </div>
          
          {/* Document Type Toggle */}
          <div className="flex bg-white/10 rounded-lg p-1">
            <button
              onClick={() => setDocumentType('quotation')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                documentType === 'quotation' 
                  ? 'bg-white text-emerald-700' 
                  : 'text-white hover:bg-white/10'
              }`}
            >
              <FileText size={16} />
              Quotation
            </button>
            <button
              onClick={() => setDocumentType('invoice')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                documentType === 'invoice' 
                  ? 'bg-white text-emerald-700' 
                  : 'text-white hover:bg-white/10'
              }`}
            >
              <Receipt size={16} />
              Invoice
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Chat Area */}
        <div className="flex-1 flex flex-col">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-md'
                      : msg.isError
                        ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 rounded-bl-md'
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-md shadow-sm'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {msg.role === 'assistant' && (
                      <Bot size={18} className="mt-1 text-emerald-600 shrink-0" />
                    )}
                    <div className="flex-1">
                      <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      <p className={`text-xs mt-1 ${
                        msg.role === 'user' ? 'text-emerald-200' : 'text-slate-400'
                      }`}>
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white dark:bg-slate-800 rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Loader2 size={18} className="animate-spin" />
                    <span className="text-sm">Generating document...</span>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Suggestions */}
          {!generatedDocument && messages.length < 3 && (
            <div className="px-4 pb-2">
              <p className="text-xs text-slate-500 mb-2">Quick suggestions:</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.slice(0, 4).map((suggestion, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSuggestionClick(suggestion)}
                    className="text-xs px-3 py-1.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 rounded-full hover:bg-emerald-200 dark:hover:bg-emerald-900/50 transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Describe the ${documentType} you want to create...`}
                className="flex-1 px-4 py-3 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-slate-700 dark:text-white"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl font-medium transition-colors flex items-center gap-2"
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                Send
              </button>
            </div>
          </form>
        </div>

        {/* Document Preview Panel */}
        {showPreview && generatedDocument && (
          <div className="w-96 border-l border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex flex-col">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800 dark:text-white">Document Preview</h3>
              <button
                onClick={() => setShowPreview(false)}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Customer Section */}
              <div className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-3">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase mb-2">
                  Customer
                </h4>
                <div className="space-y-1">
                  {editingField === 'customer.name' ? (
                    <input
                      type="text"
                      defaultValue={generatedDocument.customer?.name}
                      onBlur={(e) => handleFieldEdit('customer.name', e.target.value)}
                      autoFocus
                      className="w-full px-2 py-1 border rounded text-sm"
                    />
                  ) : (
                    <p 
                      className="font-medium text-slate-800 dark:text-white cursor-pointer hover:text-emerald-600"
                      onClick={() => setEditingField('customer.name')}
                    >
                      {generatedDocument.customer?.name || 'Not set'}
                    </p>
                  )}
                  <p className="text-xs text-slate-500">{generatedDocument.customer?.email}</p>
                  <p className="text-xs text-slate-500">{generatedDocument.customer?.phone}</p>
                  <p className="text-xs text-slate-500">{generatedDocument.customer?.address}</p>
                </div>
              </div>

              {/* Items Section */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">
                    Items ({generatedDocument.items?.length || 0})
                  </h4>
                  <button
                    onClick={addItem}
                    className="p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 rounded text-emerald-600"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <div className="space-y-2">
                  {generatedDocument.items?.map((item, idx) => (
                    <div key={idx} className="bg-slate-50 dark:bg-slate-700/50 rounded-lg p-2">
                      <div className="flex items-start justify-between">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateItem(idx, 'name', e.target.value)}
                          className="flex-1 text-sm font-medium bg-transparent border-none focus:outline-none"
                          placeholder="Item name"
                        />
                        <button
                          onClick={() => removeItem(idx)}
                          className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded text-red-500"
                        >
                          <Minus size={14} />
                        </button>
                      </div>
                      <div className="flex gap-2 mt-2 text-xs">
                        <div className="flex-1">
                          <label className="text-slate-400">Qty</label>
                          <input
                            type="number"
                            value={item.quantity}
                            onChange={(e) => updateItem(idx, 'quantity', parseInt(e.target.value) || 1)}
                            className="w-full px-2 py-1 border rounded bg-white dark:bg-slate-700"
                          />
                        </div>
                        <div className="flex-1">
                          <label className="text-slate-400">Price</label>
                          <input
                            type="number"
                            value={item.price}
                            onChange={(e) => updateItem(idx, 'price', parseFloat(e.target.value) || 0)}
                            className="w-full px-2 py-1 border rounded bg-white dark:bg-slate-700"
                          />
                        </div>
                        <div className="w-16">
                          <label className="text-slate-400">GST%</label>
                          <input
                            type="number"
                            value={item.gstRate}
                            onChange={(e) => updateItem(idx, 'gstRate', parseInt(e.target.value) || 18)}
                            className="w-full px-2 py-1 border rounded bg-white dark:bg-slate-700"
                          />
                        </div>
                      </div>
                      <div className="flex justify-between mt-2 text-xs">
                        <span className="text-slate-500">
                          {item.discount > 0 && <span className="text-red-500">-{item.discount}%</span>}
                        </span>
                        <span className="font-medium text-emerald-600">
                          {formatCurrency(item.itemTotal || (item.quantity * item.price))}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals Section */}
              <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-3 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-medium">{formatCurrency(generatedDocument.subtotal)}</span>
                </div>
                {parseFloat(generatedDocument.discountAmount) > 0 && (
                  <div className="flex justify-between text-sm text-red-500">
                    <span>Discount</span>
                    <span>-{formatCurrency(generatedDocument.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Tax (GST)</span>
                  <span className="font-medium">{formatCurrency(generatedDocument.taxAmount)}</span>
                </div>
                <div className="border-t border-emerald-200 dark:border-emerald-800 pt-2 flex justify-between">
                  <span className="font-bold text-emerald-800 dark:text-emerald-200">Total</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(generatedDocument.totalAmount)}
                  </span>
                </div>
              </div>

              {/* Template & Terms */}
              <div className="space-y-2">
                <div>
                  <label className="text-xs text-slate-500 block mb-1">Template</label>
                  <select
                    value={generatedDocument.template || 'default'}
                    onChange={(e) => setGeneratedDocument({ ...generatedDocument, template: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  >
                    <option value="default">Default Template</option>
                    <option value="modern">Modern Template</option>
                    <option value="premium">Premium Template</option>
                    <option value="blue">Blue Template</option>
                    <option value="corporate">Corporate Template</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-500 block mb-1">Payment Terms</label>
                  <input
                    type="text"
                    value={generatedDocument.paymentTerms || ''}
                    onChange={(e) => setGeneratedDocument({ ...generatedDocument, paymentTerms: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    placeholder="e.g., 50% advance, 50% on delivery"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-500 block mb-1">Notes</label>
                  <textarea
                    value={generatedDocument.notes || ''}
                    onChange={(e) => setGeneratedDocument({ ...generatedDocument, notes: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
                    rows={2}
                    placeholder="Additional notes..."
                  />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex gap-2">
              <button
                onClick={handleSave}
                className="flex-1 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
              >
                <Save size={16} />
                Save
              </button>
              <button
                onClick={handleDownload}
                disabled={downloading}
                className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center"
              >
                {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              </button>
              <button
                onClick={handleMail}
                disabled={loading}
                className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center"
              >
                <Mail size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DocumentAssistant;
