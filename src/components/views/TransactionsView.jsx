import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Download, Search, ArrowDownRight, ArrowUpRight, Pencil } from 'lucide-react';
import { apiFetch, exportToCsv, formatMoney } from '../../api.js';

const TX_CATEGORIES = [
  'Utilities', 'Pastor & Staff Welfare', 'Maintenance', 'Ministry Supplies',
  'Outreach & Charity', 'Equipment', 'Offering', 'Tithe', 'Project Fund', 'Youth Contribution', 'Other',
];

const emptyTx = () => ({
  date: new Date().toISOString().slice(0, 10),
  tx_type: 'Expense',
  category: 'Utilities',
  branch_name: 'BFCM Headquarters Sanctuary',
  description: '',
  party_name: '',
  amount: '',
  payment_method: 'Cash',
  reference_no: '',
});

export default function TransactionsView({ currency }) {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyTx());

  const load = () => {
    apiFetch('/api/transactions').then(setRows).catch(console.error);
    apiFetch('/api/branches').then(setBranches).catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const startEdit = (tx) => {
    setEditingId(tx.id);
    setForm({
      date: tx.date, tx_type: tx.tx_type, category: tx.category,
      branch_name: tx.branch_name || 'BFCM Headquarters Sanctuary',
      description: tx.description, party_name: tx.party_name || '',
      amount: tx.amount, payment_method: tx.payment_method || 'Cash', reference_no: tx.reference_no || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId) {
      await apiFetch(`/api/transactions/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
    } else {
      await apiFetch('/api/transactions', { method: 'POST', body: JSON.stringify(form) });
    }
    setEditingId(null);
    setForm(emptyTx());
    setShowForm(false);
    load();
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this transaction? If linked to an offering, project, or youth contribution, that record will also be removed.')) return;
    await apiFetch(`/api/transactions/${id}`, { method: 'DELETE' });
    load();
  };

  const filtered = rows.filter((r) => {
    const matchType = typeFilter === 'All' || r.tx_type === typeFilter;
    const q = search.toLowerCase();
    const matchQ = !q || r.description.toLowerCase().includes(q) || r.category.toLowerCase().includes(q) || (r.party_name || '').toLowerCase().includes(q) || (r.reference_no || '').toLowerCase().includes(q);
    return matchType && matchQ;
  });

  const totalIncome = filtered.filter((r) => r.tx_type === 'Income').reduce((a, b) => a + Number(b.amount || 0), 0);
  const totalExpense = filtered.filter((r) => r.tx_type === 'Expense').reduce((a, b) => a + Number(b.amount || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Church Transactions Ledger</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">All church income and expenses across offerings, projects, youth, Sunday school &amp; bills</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => exportToCsv('church-transactions.csv', filtered)} className="px-3.5 py-2 rounded-xl bg-white border border-[#e7e1d5] hover:bg-[#f5f1e8] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={() => { setEditingId(null); setForm(emptyTx()); setShowForm((v) => !v); }} className="px-4 py-2 rounded-xl bg-[#143d34] hover:bg-[#0f2f28] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Record Expense / Income
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-[#e7e1d5]">
          <div className="text-xs text-[#64716d]">Total Income (Filtered)</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">{formatMoney(totalIncome, currency)}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#e7e1d5]">
          <div className="text-xs text-[#64716d]">Total Expenses (Filtered)</div>
          <div className="text-xl font-bold text-rose-700 mt-1">{formatMoney(totalExpense, currency)}</div>
        </div>
        <div className="bg-[#143d34] text-white rounded-2xl p-4">
          <div className="text-xs text-[#d6e5df]">Net Balance</div>
          <div className="text-xl font-bold mt-1">{formatMoney(totalIncome - totalExpense, currency)}</div>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
          <div className="font-bold text-sm">{editingId ? 'Edit Transaction' : 'Record Manual Transaction'}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <select value={form.tx_type} onChange={(e) => setForm({ ...form, tx_type: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm font-semibold">
              <option value="Expense">Expense (-)</option>
              <option value="Income">Income (+)</option>
            </select>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
              {TX_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <input type="number" step="0.01" required placeholder={`Amount (${currency})`} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input required placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm sm:col-span-2" />
            <select value={form.branch_name} onChange={(e) => setForm({ ...form, branch_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
              {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
            </select>
            <input placeholder="Paid To / Received From" value={form.party_name} onChange={(e) => setForm({ ...form, party_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input placeholder="Receipt / Ref No." value={form.reference_no} onChange={(e) => setForm({ ...form, reference_no: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingId ? 'Update Transaction' : 'Save Transaction'}</button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64716d] absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" placeholder="Search transactions..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#e7e1d5] text-sm" />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-white border border-[#e7e1d5] text-sm">
          <option value="All">All Types</option>
          <option value="Income">Income Only</option>
          <option value="Expense">Expenses Only</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-[#e7e1d5] divide-y divide-[#f0ebe0] shadow-sm">
        {filtered.map((tx) => (
          <div key={tx.id} className="p-4 flex items-center justify-between gap-3 hover:bg-[#faf8f4]">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tx.tx_type === 'Income' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                {tx.tx_type === 'Income' ? <ArrowDownRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm truncate">{tx.description}</div>
                <div className="text-xs text-[#64716d] truncate">
                  {tx.date} • <span className="font-medium text-[#143d34]">{tx.category}</span>
                  {tx.party_name ? ` • ${tx.party_name}` : ''}
                  {tx.reference_no ? ` • Ref: ${tx.reference_no}` : ''}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`font-bold text-sm ${tx.tx_type === 'Income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                {tx.tx_type === 'Income' ? '+' : '-'}{formatMoney(tx.amount, currency)}
              </span>
              <button onClick={() => startEdit(tx)} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
              <button onClick={() => handleDelete(tx.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div className="p-8 text-center text-sm text-[#64716d]">No transactions found.</div>}
      </div>
    </div>
  );
}
