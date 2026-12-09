import React, { useEffect, useState, useRef } from 'react';
import API, { resolveAssetUrl } from '../../services/api';
import { showAlert, showConfirm } from '../../components/ModalDialog';
import { getStoredUser, hasPermission } from '../../superAdmin/permissions';
import {
  Plus,
  Trash,
  Calendar,
  Layers,
  FileText,
  UploadCloud,
  Tag,
  Eye,
  X,
  Download,
  FileSpreadsheet,
  Edit,
  Loader2,
  ChevronDown
} from 'lucide-react';

const DEFAULT_PAYMENT_METHODS = ['Cash', 'Card', 'UPI', 'Bank Transfer', 'Other'];

const EditableSelect = ({ name, value, onChange, options, placeholder, required }) => {
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);

  const trimmed = (value || '').trim().toLowerCase();
  const filteredOptions = typing && trimmed
    ? options.filter((opt) => opt.toLowerCase().includes(trimmed))
    : options;
  const visibleOptions = filteredOptions.length > 0 ? filteredOptions : options;

  return (
    <div className="relative">
      <input
        type="text"
        name={name}
        required={required}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => {
          setTyping(false);
          setOpen(true);
        }}
        onClick={() => {
          setTyping(false);
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setTyping(true);
          setOpen(true);
          onChange(e.target.value);
        }}
        className="w-full h-10 bg-white border border-slate-200 rounded-xl pl-3.5 pr-8 text-xs text-slate-800 focus:outline-none focus:border-blue-500 transition-colors"
      />
      <button
        type="button"
        tabIndex={-1}
        onMouseDown={(e) => {
          e.preventDefault();
          setTyping(false);
          setOpen((prev) => !prev);
        }}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 cursor-pointer"
        aria-label={`Toggle ${name} options`}
      >
        <ChevronDown size={15} />
      </button>
      {open && visibleOptions.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full max-h-44 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg py-1 text-xs text-slate-800">
          {visibleOptions.map((opt) => (
            <li
              key={opt}
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(opt);
                setTyping(false);
                setOpen(false);
              }}
              className={`px-3.5 py-2 cursor-pointer hover:bg-blue-50 hover:text-blue-700 transition-colors ${opt === value ? 'bg-blue-50/70 font-bold text-blue-700' : ''
                }`}
            >
              {opt}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const Expenses = () => {
  const fileInputRef = useRef(null);
  const [activeTab, setActiveTab] = useState('entries'); // entries, categories
  const [user, setUser] = useState(() => getStoredUser() || { role: 'admin' });
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [companyProfiles, setCompanyProfiles] = useState([]);

  // Filter States
  const [filterMonth, setFilterMonth] = useState('All');
  const [filterYear, setFilterYear] = useState('All');

  const activeCompanyId = localStorage.getItem('selectedCompanyId');
  const activeCompany = companyProfiles.find(p => p._id === activeCompanyId) || companyProfiles[0];
  const activeCurrency = activeCompany?.currency || 'INR';
  const currencySymbol = '';

  const filteredExpenses = expenses.filter(exp => {
    const matchCompany = !activeCompanyId || (exp.companyId?._id || exp.companyId) === activeCompanyId;
    if (!matchCompany) return false;

    const expDate = new Date(exp.date);
    const matchMonth = filterMonth === 'All' || (expDate.getMonth() + 1) === parseInt(filterMonth);
    const matchYear = filterYear === 'All' || expDate.getFullYear() === parseInt(filterYear);
    return matchMonth && matchYear;
  });

  const downloadCSVReport = () => {
    const headers = ['Date', 'Title', 'Category', 'Amount', 'Currency', 'Payment Method', 'Paid To', 'Payment Status', 'Notes'];
    const rows = filteredExpenses.map(exp => [
      new Date(exp.date).toLocaleDateString(),
      exp.title,
      exp.category?.name || 'Uncategorized',
      exp.amount,
      activeCurrency,
      exp.paymentMethod,
      exp.paidTo,
      exp.paymentStatus,
      exp.notes || ''
    ]);

    const csvContent = "\uFEFF" + [headers.join(','), ...rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Expenses_Report_${filterMonth === 'All' ? 'All_Months' : 'Month_' + filterMonth}_${filterYear === 'All' ? 'All_Years' : filterYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Modals / Form toggles
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Document Viewer Modal State
  const [showDocViewer, setShowDocViewer] = useState(false);
  const [docUrl, setDocUrl] = useState('');
  const [docName, setDocName] = useState('');

  // Expense Voucher Modal State
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [downloadingExpId, setDownloadingExpId] = useState(null);

  const downloadExpenseVoucher = async (expenseId, refNumber) => {
    try {
      setDownloadingExpId(expenseId);
      const res = await API.get(`/expenses/${expenseId}/download`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${refNumber || 'Expense_Voucher'}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Expense voucher download failed:', err);
      showAlert('Failed to download Expense Voucher PDF.');
    } finally {
      setDownloadingExpId(null);
    }
  };

  const handleViewDocument = (url, name) => {
    setDocUrl(url);
    setDocName(name);
    setShowDocViewer(true);
  };

  // Expense Form State
  const [expenseForm, setExpenseForm] = useState({
    title: '',
    amount: '',
    category: '',
    date: new Date().toISOString().slice(0, 10),
    paymentMethod: '',
    paidTo: '',
    notes: '',
    paymentStatus: 'Pending',
    companyId: '',
  });
  const [receiptFile, setReceiptFile] = useState(null);

  // Category Form State
  const [categoryName, setCategoryName] = useState('');
  const [categoryDesc, setCategoryDesc] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const syncUser = () => {
      const stored = getStoredUser();
      if (stored) setUser(stored);
    };
    syncUser();
    window.addEventListener('user-updated', syncUser);
    fetchData();
    return () => window.removeEventListener('user-updated', syncUser);
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [expRes, catRes, settingsRes] = await Promise.all([
        API.get('/expenses'),
        API.get('/expense-categories'),
        API.get('/settings'),
      ]);
      setExpenses(expRes.data);
      setCategories(catRes.data);
      setCompanyProfiles(settingsRes.data);
      if (settingsRes.data.length > 0) {
        const activeId = localStorage.getItem('selectedCompanyId') || settingsRes.data[0]._id;
        setExpenseForm(prev => ({ ...prev, companyId: activeId }));
      }
    } catch (err) {
      console.error('Error fetching expenses:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExpenseChange = (e) => {
    setExpenseForm({ ...expenseForm, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setReceiptFile(e.target.files[0]);
    }
  };

  const handleEditExpense = (exp) => {
    setIsEditing(true);
    setEditingId(exp._id);
    setExpenseForm({
      title: exp.title || '',
      amount: exp.amount || '',
      category: exp.category?.name || '',
      date: exp.date ? new Date(exp.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      paymentMethod: exp.paymentMethod || '',
      paidTo: exp.paidTo || '',
      notes: exp.notes || '',
      paymentStatus: exp.paymentStatus || 'Pending',
      companyId: exp.companyId?._id || exp.companyId || '',
    });
    setReceiptFile(null);
    setShowAddExpense(true);
  };

  const closeExpenseModal = () => {
    setShowAddExpense(false);
    setIsEditing(false);
    setEditingId(null);
    setExpenseForm({
      title: '',
      amount: '',
      category: '',
      date: new Date().toISOString().slice(0, 10),
      paymentMethod: '',
      paidTo: '',
      notes: '',
      paymentStatus: 'Pending',
      companyId: localStorage.getItem('selectedCompanyId') || companyProfiles[0]?._id || '',
    });
    setReceiptFile(null);
  };

  // Submit dynamic expense
  const handleExpenseSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!expenseForm.category || !expenseForm.category.trim()) {
      setErrorMsg('Please select or enter a category.');
      return;
    }
    if (!expenseForm.paymentMethod || !expenseForm.paymentMethod.trim()) {
      setErrorMsg('Please select or enter a payment method.');
      return;
    }

    try {
      setLoading(true);
      const data = new FormData();
      data.append('title', expenseForm.title);
      data.append('amount', expenseForm.amount);
      data.append('category', expenseForm.category);
      data.append('date', expenseForm.date);
      data.append('paymentMethod', expenseForm.paymentMethod);
      data.append('paidTo', expenseForm.paidTo);
      data.append('notes', expenseForm.notes);
      data.append('paymentStatus', expenseForm.paymentStatus);
      if (expenseForm.companyId) {
        data.append('companyId', expenseForm.companyId);
      }
      if (receiptFile) {
        data.append('receipt', receiptFile);
      }

      if (isEditing) {
        await API.put(`/expenses/${editingId}`, data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        await API.post('/expenses', data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      // Clear Form & Close Modal
      setExpenseForm({
        title: '',
        amount: '',
        category: '',
        date: new Date().toISOString().slice(0, 10),
        paymentMethod: '',
        paidTo: '',
        notes: '',
        paymentStatus: 'Pending',
        companyId: companyProfiles[0]?._id || '',
      });
      setReceiptFile(null);
      setIsEditing(false);
      setEditingId(null);
      setShowAddExpense(false);
      fetchData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Error submitting expense.');
    } finally {
      setLoading(false);
    }
  };

  // Dynamic category submit
  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    if (!categoryName) return;
    try {
      await API.post('/expense-categories', { name: categoryName, description: categoryDesc });
      setCategoryName('');
      setCategoryDesc('');
      fetchData();
    } catch (err) {
      showAlert(err.response?.data?.message || 'Error creating category.');
    }
  };

  // Delete Category
  const handleDeleteCategory = async (catId) => {
    const confirmed = await showConfirm({
      title: 'Delete Category',
      message: 'Are you sure you want to delete this category?',
      confirmText: 'Delete',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await API.delete(`/expense-categories/${catId}`);
      fetchData();
    } catch (err) {
      showAlert(err.response?.data?.message || 'Error deleting category.');
    }
  };

  // Admin approvals toggles
  const handleApproval = async (expId, statusVal) => {
    try {
      await API.put(`/expenses/${expId}/status`, { status: statusVal });
      fetchData();
    } catch (err) {
      showAlert(err.response?.data?.message || 'Approval state toggle failed.');
    }
  };

  // dynamic payment status updates
  const handlePaymentToggle = async (expId, currentPayStatus) => {
    try {
      const nextStatus = currentPayStatus === 'Paid' ? 'Pending' : 'Paid';
      await API.put(`/expenses/${expId}/payment`, { paymentStatus: nextStatus });
      fetchData();
    } catch (err) {
      showAlert(err.response?.data?.message || 'Payment state toggle failed.');
    }
  };

  // Delete Expense
  const handleDeleteExpense = async (expId) => {
    const confirmed = await showConfirm({
      title: 'Delete Expense',
      message: 'Delete this expense permanently?',
      confirmText: 'Delete',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await API.delete(`/expenses/${expId}`);
      fetchData();
    } catch (err) {
      showAlert(err.response?.data?.message || 'Deletion failed.');
    }
  };

  return (
    <div className="flex-1 bg-slate-50 text-slate-850 w-full max-w-full">
      {/* Tab controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6 sm:mb-8 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => setActiveTab('entries')}
            className={`px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all duration-200 cursor-pointer ${activeTab === 'entries'
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
          >
            Expense Entries
          </button>
          {hasPermission(user, 'expenses', 'create') && (
            <button
              onClick={() => setActiveTab('categories')}
              className={`px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all duration-200 cursor-pointer ${activeTab === 'categories'
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                }`}
            >
              Category
            </button>
          )}
        </div>

        {activeTab === 'entries' && hasPermission(user, 'expenses', 'create') && (
          <button
            onClick={() => {
              setIsEditing(false);
              setEditingId(null);
              setExpenseForm(prev => ({
                ...prev,
                category: '',
                paymentMethod: '',
                companyId: localStorage.getItem('selectedCompanyId') || companyProfiles[0]?._id || ''
              }));
              setShowAddExpense(true);
            }}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl font-semibold text-xs transition-all cursor-pointer shadow-lg shadow-blue-500/10 self-start sm:self-auto"
          >
            <Plus size={16} />
            Add Expense
          </button>
        )}
      </div>

      {activeTab === 'entries' ? (
        /* ================= EXPENSE ENTRIES DISPLAY GRID ================= */
        <>
          {/* Reports & Filtering Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 bg-white border border-slate-200 p-4 rounded-2xl shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Month Filter</span>
                <select
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer min-w-[140px]"
                >
                  <option value="All">All Months</option>
                  <option value="1">January</option>
                  <option value="2">February</option>
                  <option value="3">March</option>
                  <option value="4">April</option>
                  <option value="5">May</option>
                  <option value="6">June</option>
                  <option value="7">July</option>
                  <option value="8">August</option>
                  <option value="9">September</option>
                  <option value="10">October</option>
                  <option value="11">November</option>
                  <option value="12">December</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Year Filter</span>
                <select
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer min-w-[110px]"
                >
                  <option value="All">All Years</option>
                  <option value="2026">2026</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                </select>
              </div>
            </div>

            <button
              onClick={downloadCSVReport}
              className="inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer shadow-lg shadow-emerald-500/10 hover:-translate-y-0.5 transition-all self-end md:self-center"
            >
              <FileSpreadsheet size={14} />
              Download CSV Report
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="table-responsive-container">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                    <th className="px-6 py-4">Expense Details</th>
                    <th className="px-6 py-4">Category</th>
                    <th className="px-6 py-4">Financials</th>
                    <th className="px-6 py-4">Payment Status</th>
                    <th className="px-6 py-4">Receipt</th>
                    <th className="px-6 py-4">Verification Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-12 text-slate-400 font-medium">
                        No expense records matching the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((exp) => (
                      <tr key={exp._id} className="hover:bg-slate-50 transition-colors">
                        {/* Details */}
                        <td className="px-6 py-4">
                          <p className="font-semibold text-slate-800 leading-tight">{exp.title}</p>
                          <p className="text-[10px] text-slate-500 flex items-center gap-1 mt-1">
                            <Calendar size={12} /> {new Date(exp.date).toLocaleDateString()}
                            {exp.notes && <span className="text-slate-400 italic">• {exp.notes}</span>}
                          </p>
                        </td>

                        {/* Category */}
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-700 px-2 py-1 rounded-lg border border-slate-200">
                            <Tag size={12} className="text-slate-500" />
                            {exp.category?.name || 'Uncategorized'}
                          </span>
                        </td>

                        {/* Financials */}
                        <td className="px-6 py-4">
                          <p className="font-extrabold text-slate-900">{currencySymbol}{exp.amount.toFixed(2)}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">Via {exp.paymentMethod} to {exp.paidTo}</p>
                        </td>

                        {/* Payment Status */}
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${exp.paymentStatus === 'Paid' ? 'bg-emerald-50 text-emerald-700 border-emerald-250' :
                            'bg-amber-50 text-amber-700 border-amber-250'
                            }`}>
                            {exp.paymentStatus}
                          </span>
                        </td>

                        {/* Receipt */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                setSelectedExpense(exp);
                                setShowVoucherModal(true);
                              }}
                              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-3.5 py-1.5 rounded-xl text-xs font-bold tracking-wide transition-all cursor-pointer shadow-sm"
                            >
                              <Eye size={13} className="text-slate-450" />
                              View
                            </button>
                            <button
                              disabled={downloadingExpId === exp._id}
                              onClick={() => downloadExpenseVoucher(exp._id, exp.voucherNo || `EXP-${exp._id.slice(-6).toUpperCase()}`)}
                              className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-500 font-bold disabled:opacity-50 cursor-pointer bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 shadow-sm transition-all hover:bg-slate-50"
                            >
                              {downloadingExpId === exp._id ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <Download size={12} />
                              )}
                              Voucher PDF
                            </button>
                            {exp.receiptUrl ? (
                              <button
                                onClick={() => handleViewDocument(exp.receiptUrl, exp.title)}
                                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-500 font-semibold cursor-pointer hover:underline"
                              >
                                <FileText size={13} /> File
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">No File</span>
                            )}
                          </div>
                        </td>

                        {/* Verification Actions */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            {/* Payment Toggle */}
                            <button
                              onClick={() => handlePaymentToggle(exp._id, exp.paymentStatus)}
                              className={`px-2 py-1 border text-xs font-bold rounded-lg cursor-pointer transition-all duration-200 ${exp.paymentStatus === 'Paid'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/50'
                                : 'bg-amber-50 text-amber-755 border-amber-200 hover:bg-amber-100/50'
                                }`}
                              title="Toggle Payment Status"
                            >
                              {exp.paymentStatus === 'Paid' ? 'Paid' : 'Mark Paid'}
                            </button>

                            {/* Edit */}
                            <button
                              onClick={() => handleEditExpense(exp)}
                              className="p-1.5 bg-white hover:bg-blue-50 text-slate-500 hover:text-blue-600 rounded-lg transition-colors cursor-pointer border border-slate-200 hover:border-blue-200"
                              title="Edit Record"
                            >
                              <Edit size={14} />
                            </button>

                            {/* Delete */}
                            <button
                              onClick={() => handleDeleteExpense(exp._id)}
                              className="p-1.5 bg-white hover:bg-red-50 text-slate-500 hover:text-red-600 rounded-lg transition-colors cursor-pointer border border-slate-200 hover:border-red-200"
                              title="Delete permanently"
                            >
                              <Trash size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* ================= CATEGORIES MANAGER VIEW (ADMIN ONLY) ================= */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Create Category form */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 h-fit shadow-sm">
            <h3 className="font-extrabold text-base text-slate-800 mb-4 flex items-center gap-2">
              <Layers className="text-blue-600" size={18} /> Add Dynamic Category
            </h3>
            <form onSubmit={handleCategorySubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Category Name</label>
                <input
                  type="text"
                  required
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-slate-800 text-sm focus:outline-none focus:border-blue-500 transition-colors"
                  placeholder="e.g. Internet Bill"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Description</label>
                <textarea
                  value={categoryDesc}
                  onChange={(e) => setCategoryDesc(e.target.value)}
                  rows="3"
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-slate-800 text-sm focus:outline-none focus:border-blue-500 transition-colors resize-none"
                  placeholder="Allocate operational notes..."
                ></textarea>
              </div>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-500 text-white rounded-xl py-3 font-semibold text-xs transition-colors cursor-pointer shadow-lg shadow-blue-500/10"
              >
                Provision Category
              </button>
            </form>
          </div>

          {/* Categories database list */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="font-extrabold text-base text-slate-800 mb-6">Standard Registry Collections</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {categories.map((cat) => (
                <div key={cat._id} className="bg-slate-50 border border-slate-200 p-4 rounded-xl flex items-start justify-between gap-4 group hover:border-slate-300 hover:bg-white transition-all shadow-sm">
                  <div>
                    <h4 className="font-extrabold text-sm text-slate-800 leading-tight">{cat.name}</h4>
                    <p className="text-xs text-slate-500 mt-1">{cat.description || 'No descriptive context allocated.'}</p>
                  </div>
                  <button
                    onClick={() => handleDeleteCategory(cat._id)}
                    className="p-1.5 bg-white hover:bg-red-50 text-slate-500 hover:text-red-600 rounded-lg border border-slate-200 hover:border-red-200 cursor-pointer opacity-0 group-hover:opacity-100 transition-all shadow-sm"
                    title="Remove category"
                  >
                    <Trash size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= DYNAMIC LOGGING EXPENSE MODAL ================= */}
      {showAddExpense && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <form
            onSubmit={handleExpenseSubmit}
            className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-slate-800"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white">
              <h3 className="text-base font-bold text-slate-900">{isEditing ? 'Edit Expense' : 'Add Expense'}</h3>
              <button
                type="button"
                onClick={closeExpenseModal}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-lg hover:bg-slate-100 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Form Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar bg-white">
              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Expense Title</label>
                  <input
                    type="text"
                    name="title"
                    required
                    value={expenseForm.title}
                    onChange={handleExpenseChange}
                    className="w-full h-10 bg-white border border-slate-200 rounded-xl px-3.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 transition-colors"
                    placeholder="e.g. Internet Broadband May"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Cost</label>
                  <input
                    type="number"
                    name="amount"
                    required
                    value={expenseForm.amount}
                    onChange={handleExpenseChange}
                    className="w-full h-10 bg-white border border-slate-200 rounded-xl px-3.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 transition-colors"
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Select Category</label>
                  <EditableSelect
                    name="category"
                    required
                    value={expenseForm.category}
                    onChange={(val) => setExpenseForm(prev => ({ ...prev, category: val }))}
                    options={categories.map((cat) => cat.name)}
                    placeholder="Select or enter category"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Expenditure Date</label>
                  <input
                    type="date"
                    name="date"
                    required
                    value={expenseForm.date}
                    onChange={handleExpenseChange}
                    className="w-full h-10 bg-white border border-slate-200 rounded-xl px-3.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 transition-colors cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Payment Type Method</label>
                  <EditableSelect
                    name="paymentMethod"
                    required
                    value={expenseForm.paymentMethod}
                    onChange={(val) => setExpenseForm(prev => ({ ...prev, paymentMethod: val }))}
                    options={[
                      ...new Set([
                        ...DEFAULT_PAYMENT_METHODS,
                        ...expenses.map((exp) => exp.paymentMethod).filter(Boolean),
                      ]),
                    ]}
                    placeholder="Select or enter payment method"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Paid Out To</label>
                  <input
                    type="text"
                    name="paidTo"
                    required
                    value={expenseForm.paidTo}
                    onChange={handleExpenseChange}
                    className="w-full h-10 bg-white border border-slate-200 rounded-xl px-3.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 transition-colors"
                    placeholder="e.g. Jio Fibres Co."
                  />
                </div>
              </div>

              {/* Receipt File upload drop box */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Bill Invoice Receipt File</label>
                <div
                  onClick={() => fileInputRef.current.click()}
                  className="w-full bg-slate-50 border border-dashed border-slate-200 hover:border-blue-500 hover:bg-slate-100/50 rounded-xl py-4 flex items-center justify-center gap-3 cursor-pointer transition-colors"
                >
                  <UploadCloud className="text-slate-400 group-hover:text-blue-500" size={18} />
                  <span className="text-xs font-semibold text-slate-600">
                    {receiptFile ? receiptFile.name : 'Click to select supporting document'}
                  </span>
                  <span className="text-[10px] text-slate-400">(PDF, JPG, PNG - Max 5MB)</span>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                    accept=".pdf,.png,.jpg,.jpeg"
                  />
                </div>
              </div>



              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Payment Status</label>
                  <select
                    name="paymentStatus"
                    value={expenseForm.paymentStatus}
                    onChange={handleExpenseChange}
                    className="w-full h-10 bg-white border border-slate-200 rounded-xl px-3.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 transition-colors cursor-pointer"
                  >
                    <option value="Pending">Pending (Log as bill due)</option>
                    <option value="Paid">Paid (Cash logged payout)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Notes</label>
                  <input
                    type="text"
                    name="notes"
                    value={expenseForm.notes}
                    onChange={handleExpenseChange}
                    className="w-full h-10 bg-white border border-slate-200 rounded-xl px-3.5 text-xs text-slate-800 focus:outline-none focus:border-blue-500 transition-colors"
                    placeholder="e.g. Approved monthly recurring"
                  />
                </div>
              </div>

            </div>

            {/* Footer */}
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={closeExpenseModal}
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-500 text-xs font-semibold cursor-pointer transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer shadow-lg shadow-blue-500/10 transition-colors"
              >
                {loading ? 'Saving Changes...' : (isEditing ? 'Save Changes' : 'Save')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= DOCUMENT VIEWER MODAL ================= */}
      {showDocViewer && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-6 animate-fade-in animate-duration-200">
          <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-3xl p-6 h-[85vh] flex flex-col shadow-2xl relative">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-black text-slate-850 flex items-center gap-2">
                  <FileText className="text-blue-600" size={18} /> Document Preview
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{docName}</p>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={resolveAssetUrl(docUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download="receipt"
                  className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold border border-slate-200 flex items-center gap-1.5 transition-all shadow-sm"
                >
                  Download Receipt
                </a>
                <button
                  onClick={() => setShowDocViewer(false)}
                  className="text-slate-600 hover:text-slate-850 transition-all font-bold text-xs bg-white border border-slate-200 shadow-sm"
                >
                  ✕ Close
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 flex items-center justify-center relative">
              {docUrl.toLowerCase().startsWith('data:application/pdf') || docUrl.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={resolveAssetUrl(docUrl)}
                  className="w-full h-full border-0"
                  title="Document Preview"
                />
              ) : (
                <img
                  src={resolveAssetUrl(docUrl)}
                  alt="Document Preview"
                  className="max-w-full max-h-full object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: EXPENSE PAYMENT VOUCHER LIVE VIEWER ================= */}
      {showVoucherModal && selectedExpense && (() => {
        const activeCompany = selectedExpense.companyId && typeof selectedExpense.companyId === 'object'
          ? selectedExpense.companyId
          : (companyProfiles.find(p => p._id === selectedExpense.companyId) || companyProfiles[0] || {});

        return (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start justify-center p-4 sm:p-6 overflow-y-auto animate-fade-in">
            <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl relative my-8">

              {/* Close Button */}
              <button
                onClick={() => {
                  setShowVoucherModal(false);
                  setSelectedExpense(null);
                }}
                className="absolute top-6 right-6 text-slate-400 hover:text-slate-850 transition-colors cursor-pointer p-1.5 hover:bg-slate-50 rounded-lg"
              >
                <X size={20} />
              </button>

              {/* Header info */}
              <div className="pb-6 mb-6 border-b border-slate-200">

                <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                  <FileText size={20} className="text-blue-600" />
                  Debit Voucher Viewer
                </h3>
              </div>

              {/* HIGH FIDELITY PAPER VOUCHER SHEET */}
              <div className="bg-[#FAF9F5] text-black border border-slate-300 p-6 sm:p-10 shadow-lg rounded-sm space-y-6 select-text max-w-[800px] mx-auto text-left font-sans leading-relaxed">

                {/* Top corporate header & Meta details */}
                <div className="flex flex-row justify-between items-start gap-4 pb-4 border-b border-slate-300">
                  {/* Corporate Branding Vector / Uploaded Logo */}
                  <div className="flex items-center gap-3">
                    {activeCompany.logoSquareUrl ? (
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveAssetUrl(activeCompany.logoSquareUrl)}
                          alt="Company Logo"
                          className="w-20 h-20 object-contain"
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                        {activeCompany.logoUrl ? (
                          <img
                            src={resolveAssetUrl(activeCompany.logoUrl)}
                            alt="Brand Logo"
                            className="h-20 object-contain"
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        ) : (
                          <div>
                            <h2 className="text-base font-black text-[#002e6e] uppercase tracking-tight">
                              {activeCompany.companyName || 'CORPORATE PROCUREMENT'}
                            </h2>
                            <p className="text-[7.5px] font-bold text-slate-500 tracking-[0.05em] uppercase leading-relaxed max-w-[400px]">
                              {activeCompany.gstNumber ? `GSTIN: ${activeCompany.gstNumber} | ` : ''}
                              {activeCompany.address || 'Internal Audit Ledger'}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : activeCompany.logoUrl ? (
                      <img
                        src={resolveAssetUrl(activeCompany.logoUrl)}
                        alt="Brand Logo"
                        className="h-20 object-contain"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="relative w-8 h-8 bg-[#002e6e] flex items-center justify-center font-black text-white text-xs select-none">
                          {(activeCompany.companyName || 'C')[0]}
                        </div>
                        <div>
                          <h2 className="text-sm font-black text-[#002e6e] uppercase tracking-tight">
                            {activeCompany.companyName || 'CORPORATE PROCUREMENT'}
                          </h2>
                          <p className="text-[7.5px] font-bold text-slate-500 tracking-[0.05em] uppercase leading-relaxed max-w-[400px]">
                            {activeCompany.gstNumber ? `GSTIN: ${activeCompany.gstNumber} | ` : ''}
                            {activeCompany.address || 'Internal Audit Ledger'}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Voucher ID and Date (No Box) */}
                  <div className="text-[10px] font-bold text-black flex flex-col justify-center gap-1 bg-transparent select-none text-right">
                    <div>Date : {new Date(selectedExpense.date).toLocaleDateString('en-GB')}</div>
                    <div>Voucher No : {selectedExpense.voucherNo || ('EXP-' + selectedExpense._id.substr(-6).toUpperCase())}</div>
                  </div>
                </div>

                {/* Centered Voucher Title */}
                <h1 className="text-xl font-extrabold text-[#002e6e] text-center uppercase tracking-wide my-2 select-none decoration-double underline">
                  DEBIT PAYMENT VOUCHER
                </h1>

                {/* Voucher Specifics */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[10px] text-black bg-white border border-slate-200 p-4 rounded-none">
                  <div className="space-y-1.5">
                    <p><span className="text-slate-500 font-bold uppercase select-none">Paid Out To:</span> <span className="font-bold text-black text-[10.5px]">{selectedExpense.paidTo || 'N/A'}</span></p>
                    <p><span className="text-slate-500 font-bold uppercase select-none">Expense Category:</span> <span className="font-semibold text-black">{selectedExpense.category?.name || 'Uncategorized'}</span></p>
                    <p><span className="text-slate-500 font-bold uppercase select-none">Expense Title:</span> <span className="font-medium text-slate-800">{selectedExpense.title}</span></p>
                  </div>
                  <div className="space-y-1.5">
                    <p><span className="text-slate-500 font-bold uppercase select-none">Payment Method:</span> <span className="font-semibold text-black">{selectedExpense.paymentMethod}</span></p>
                    <p><span className="text-slate-500 font-bold uppercase select-none">Payment Status:</span> <span className={`inline-flex text-[9px] font-black px-1.5 py-0.5 rounded-full ${selectedExpense.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-amber-100 text-amber-800 border border-amber-300'}`}>{selectedExpense.paymentStatus}</span></p>
                    <p><span className="text-slate-500 font-bold uppercase select-none">Custom Notes:</span> <span className="text-slate-700 italic">{selectedExpense.notes || 'No description comments logged.'}</span></p>
                  </div>
                </div>

                {/* Ledger breakdown grid */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-black text-[10px] text-black bg-white">
                    <thead>
                      <tr className="bg-[#e8e5d3] border-b border-black text-[9px] font-bold text-black select-none">
                        <th className="border-r border-black p-2 text-center w-12">S NO</th>
                        <th className="border-r border-black p-2 text-left">Particulars Description</th>
                        <th className="p-2 text-right w-36">Debit Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="h-10">
                        <td className="border-r border-black p-2 text-center">1</td>
                        <td className="border-r border-black p-2 text-left font-medium">
                          {selectedExpense.title} <span className="text-slate-500 font-normal">[{selectedExpense.category?.name || 'Category'}]</span>
                        </td>
                        <td className="p-2 text-right font-semibold">{currencySymbol}{selectedExpense.amount.toFixed(2)}</td>
                      </tr>
                      <tr className="bg-[#e8e5d3] font-bold border-t border-black h-8 text-black">
                        <td className="border-r border-black p-2"></td>
                        <td className="border-r border-black p-2 text-right uppercase tracking-wider select-none">Grand Total Payout:</td>
                        <td className="p-2 text-right">{currencySymbol}{selectedExpense.amount.toFixed(2)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Amount in words & Signature card */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 text-[9.5px] text-black pt-4 border-t border-slate-300">
                  <div className="md:col-span-7 space-y-1">
                    <p className="text-slate-500 font-semibold uppercase select-none">Total Amount (in {activeCurrency} spelling conversion):</p>
                    <p className="font-extrabold text-black pr-2">{selectedExpense.amountInWords || ''}</p>
                  </div>

                  <div className="md:col-span-5 flex flex-col justify-end space-y-0.5 pl-4 border-l border-slate-200">
                    <p className="text-slate-500 font-bold uppercase select-none mb-1">Voucher Signatures</p>
                    <p className="text-[#333333]"><span className="text-slate-400 select-none">Prepared By:</span> Internal Auditor</p>
                    <p className="text-[#333333]"><span className="text-slate-400 select-none">Authorized By:</span> Corporate CFO</p>
                  </div>
                </div>

              </div>

              {/* INTEGRATED RECEIPTS PREVIEW (AT THE BOTTOM FOR SIMULTANEOUS REVIEW) */}
              {selectedExpense.receiptUrl ? (
                <div className="mt-8 border-t border-slate-200 pt-6">
                  <h4 className="text-sm font-extrabold text-slate-800 mb-3 flex items-center gap-2">
                    <FileText className="text-blue-600" size={16} /> Supporting Receipt Attachment
                  </h4>
                  <div className="bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 h-96 flex items-center justify-center relative">
                    {selectedExpense.receiptUrl.toLowerCase().startsWith('data:application/pdf') || selectedExpense.receiptUrl.toLowerCase().endsWith('.pdf') ? (
                      <iframe
                        src={resolveAssetUrl(selectedExpense.receiptUrl)}
                        className="w-full h-full border-0"
                        title="Receipt Preview"
                      />
                    ) : (
                      <img
                        src={resolveAssetUrl(selectedExpense.receiptUrl)}
                        alt="Receipt Preview"
                        className="max-w-full max-h-full object-contain p-2"
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-500 font-semibold select-none">
                  No supporting physical receipt uploaded for this ledger expense record.
                </div>
              )}

              {/* Footer Buttons */}
              <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-slate-200">
                <button
                  disabled={downloadingExpId === selectedExpense._id}
                  onClick={() => downloadExpenseVoucher(selectedExpense._id, selectedExpense.voucherNo || `EXP-${selectedExpense._id.slice(-6).toUpperCase()}`)}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer transition-colors shadow-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {downloadingExpId === selectedExpense._id ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Download size={13} />
                  )}
                  Download PDF
                </button>
                <button
                  onClick={() => {
                    setShowVoucherModal(false);
                    setSelectedExpense(null);
                  }}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-slate-850 text-xs font-semibold cursor-pointer transition-colors shadow-sm bg-white"
                >
                  Close Voucher
                </button>
              </div>

            </div>
          </div>
        )
      })()}
    </div>
  );
};

export default Expenses;
