import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Download, Search, Sparkles, Pencil } from 'lucide-react';
import { apiFetch, exportToCsv, formatMoney } from '../../api.js';

const CATEGORIES = [
  'General Offering', 'Tithe', 'Thanksgiving', 'First Fruits',
  'Missions', 'Sunday School Offering', 'Youth Offering', 'Welfare / Benevolence', 'Other',
];
const SERVICES = [
  'Main Covenant Service', 'First Service', 'Midweek Service',
  'Youth Fellowship', 'Sunday School', 'Thanksgiving Service', 'Special Revival',
];
const METHODS = ['Cash', 'Mobile Money', 'Bank Transfer', 'Cheque', 'Card'];

const emptyForm = () => ({
  date: new Date().toISOString().slice(0, 10),
  service_name: 'Main Covenant Service',
  category: 'General Offering',
  branch_name: 'BFCM Headquarters Sanctuary',
  member_name: 'Congregation',
  amount: '',
  payment_method: 'Cash',
  reference_no: '',
  notes: '',
});

export default function OfferingsView({ currency }) {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [error, setError] = useState('');

  const load = () => {
    apiFetch('/api/offerings').then(setRows).catch(console.error);
    apiFetch('/api/branches').then(setBranches).catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const startNew = () => {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
  };

  const startEdit = (row) => {
    setEditingId(row.id);
    setForm({
      date: row.date,
      service_name: row.service_name,
      category: row.category,
      branch_name: row.branch_name || 'BFCM Headquarters Sanctuary',
      member_name: row.member_name,
      amount: row.amount,
      payment_method: row.payment_method,
      reference_no: row.reference_no || '',
      notes: row.notes || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await apiFetch(`/api/offerings/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
      } else {
        await apiFetch('/api/offerings', { method: 'POST', body: JSON.stringify(form) });
      }
      setEditingId(null);
      setForm(emptyForm());
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this offering record? It will also remove its entry from Transactions.')) return;
    await apiFetch(`/api/offerings/${id}`, { method: 'DELETE' });
    load();
  };

  const filtered = rows.filter((r) => {
    const matchCat = catFilter === 'All' || r.category === catFilter;
    const q = search.toLowerCase();
    const matchQ = !q || r.member_name.toLowerCase().includes(q) || r.service_name.toLowerCase().includes(q) || (r.reference_no || '').toLowerCase().includes(q) || (r.notes || '').toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const totalFiltered = filtered.reduce((acc, r) => acc + Number(r.amount || 0), 0);
  const totalTithes = rows.filter((r) => r.category === 'Tithe').reduce((acc, r) => acc + Number(r.amount || 0), 0);
  const totalGeneral = rows.filter((r) => r.category !== 'Tithe').reduce((acc, r) => acc + Number(r.amount || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Offerings &amp; Tithes Details</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">Detailed church giving records (synced with Transactions Ledger)</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => exportToCsv('church-offerings-tithes.csv', filtered)} className="px-3.5 py-2 rounded-xl bg-white border border-[#e7e1d5] hover:bg-[#f5f1e8] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={startNew} className="px-4 py-2 rounded-xl bg-[#143d34] hover:bg-[#0f2f28] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Record Offering / Tithe
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-[#e7e1d5]">
          <div className="text-xs text-[#64716d] font-medium">Total Offerings (Non-Tithe)</div>
          <div className="text-xl font-bold text-[#143d34] mt-1">{formatMoney(totalGeneral, currency)}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#e7e1d5]">
          <div className="text-xs text-[#64716d] font-medium">Total Tithes</div>
          <div className="text-xl font-bold text-[#c9973b] mt-1">{formatMoney(totalTithes, currency)}</div>
        </div>
        <div className="bg-[#143d34] text-white rounded-2xl p-4">
          <div className="text-xs text-[#d6e5df] font-medium">Filtered Total ({filtered.length} records)</div>
          <div className="text-xl font-bold mt-1">{formatMoney(totalFiltered, currency)}</div>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-bold text-base">
            <Sparkles className="w-4 h-4 text-[#c9973b]" /> {editingId ? 'Edit Offering / Tithe Record' : 'New Offering / Tithe Entry'}
          </div>
          {error && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="text-xs font-semibold space-y-1">
              <span>Date</span>
              <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Category</span>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Branch</span>
              <select value={form.branch_name} onChange={(e) => setForm({ ...form, branch_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Service</span>
              <select value={form.service_name} onChange={(e) => setForm({ ...form, service_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                {SERVICES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Amount ({currency})</span>
              <input type="number" step="0.01" required placeholder="0.00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Member / Source Name</span>
              <input type="text" value={form.member_name} onChange={(e) => setForm({ ...form, member_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Payment Method</span>
              <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                {METHODS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Receipt / Reference No.</span>
              <input type="text" value={form.reference_no} onChange={(e) => setForm({ ...form, reference_no: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Notes</span>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">
              {editingId ? 'Update Offering' : 'Save Offering Record'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64716d] absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" placeholder="Search by member, service, reference, or notes..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#e7e1d5] text-sm" />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-white border border-[#e7e1d5] text-sm">
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-[#e7e1d5] overflow-hidden shadow-sm">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f5f1e8] text-xs uppercase text-[#4e5b57]">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Service / Branch</th>
                <th className="px-4 py-3">Member / Source</th>
                <th className="px-4 py-3">Method &amp; Ref</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0ebe0]">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#faf8f4]">
                  <td className="px-4 py-3 whitespace-nowrap">{r.date}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${r.category === 'Tithe' ? 'bg-amber-100 text-amber-800' : 'bg-[#e8f0ec] text-[#143d34]'}`}>
                      {r.category}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div>{r.service_name}</div>
                    <div className="text-xs text-[#64716d]">{r.branch_name}</div>
                  </td>
                  <td className="px-4 py-3 font-medium">{r.member_name}</td>
                  <td className="px-4 py-3 text-xs text-[#64716d]">
                    {r.payment_method} {r.reference_no ? `• ${r.reference_no}` : ''}
                    {r.notes ? <div className="text-[11px]">{r.notes}</div> : null}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-[#143d34]">{formatMoney(r.amount, currency)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => startEdit(r)} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer mr-1" title="Edit">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(r.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="md:hidden divide-y divide-[#f0ebe0]">
          {filtered.map((r) => (
            <div key={r.id} className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${r.category === 'Tithe' ? 'bg-amber-100 text-amber-800' : 'bg-[#e8f0ec] text-[#143d34]'}`}>{r.category}</span>
                  <span className="text-xs text-[#64716d]">{r.date}</span>
                </div>
                <div className="font-semibold text-sm">{r.member_name}</div>
                <div className="text-xs text-[#64716d]">{r.service_name} • {r.payment_method}</div>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <span className="font-bold text-sm text-[#143d34]">{formatMoney(r.amount, currency)}</span>
                <div className="flex gap-1">
                  <button onClick={() => startEdit(r)} className="p-1 text-[#143d34]"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => handleDelete(r.id)} className="p-1 text-rose-600"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {filtered.length === 0 && <div className="p-8 text-center text-sm text-[#64716d]">No matching offering records found.</div>}
      </div>
    </div>
  );
}
