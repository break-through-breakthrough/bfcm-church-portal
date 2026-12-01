import React, { useEffect, useState } from 'react';
import { Plus, Trash2, CheckCircle2, Smartphone, CreditCard, Pencil } from 'lucide-react';
import { apiFetch, formatMoney } from '../../api.js';

const emptyPledge = () => ({
  member_name: '', phone: '', branch_name: 'BFCM Headquarters Sanctuary',
  purpose: 'Sanctuary Building Pledge', pledged_amount: '', paid_amount: 0, due_date: '', notes: '',
});

export default function PledgesView({ currency }) {
  const [data, setData] = useState({ pledges: [], payments: [] });
  const [branches, setBranches] = useState([]);
  const [subTab, setSubTab] = useState('payments');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyPledge());

  const load = () => {
    apiFetch('/api/pledges').then(setData).catch(console.error);
    apiFetch('/api/branches').then(setBranches).catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const verifyPayment = async (id) => {
    await apiFetch(`/api/pledge-payments/${id}/verify`, { method: 'POST' });
    load();
  };

  const deletePayment = async (id) => {
    if (!confirm('Delete this mobile payment record?')) return;
    await apiFetch(`/api/pledge-payments/${id}`, { method: 'DELETE' });
    load();
  };

  const startEditPledge = (pl) => {
    setEditingId(pl.id);
    setForm({
      member_name: pl.member_name, phone: pl.phone, branch_name: pl.branch_name,
      purpose: pl.purpose, pledged_amount: pl.pledged_amount, paid_amount: pl.paid_amount,
      due_date: pl.due_date || '', notes: pl.notes || '',
    });
    setShowForm(true);
  };

  const savePledge = async (e) => {
    e.preventDefault();
    if (editingId) {
      await apiFetch(`/api/pledges/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
    } else {
      await apiFetch('/api/pledges', { method: 'POST', body: JSON.stringify(form) });
    }
    setEditingId(null);
    setForm(emptyPledge());
    setShowForm(false);
    load();
  };

  const deletePledge = async (id) => {
    if (!confirm('Delete this pledge?')) return;
    await apiFetch(`/api/pledges/${id}`, { method: 'DELETE' });
    load();
  };

  const pendingCount = data.payments.filter((p) => p.status !== 'Verified').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Pledges &amp; Phone Payments</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">See payments made by participants on their phones and verify them straight into church records</p>
        </div>
        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-[#e7e1d5]">
          <button onClick={() => setSubTab('payments')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${subTab === 'payments' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}>
            Phone Payments {pendingCount > 0 ? `(${pendingCount} Pending)` : ''}
          </button>
          <button onClick={() => setSubTab('pledges')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${subTab === 'pledges' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}>
            All Pledges ({data.pledges.length})
          </button>
        </div>
      </div>

      {subTab === 'payments' ? (
        <div className="space-y-3">
          {data.payments.length === 0 && (
            <div className="bg-white rounded-2xl p-8 text-center text-sm text-[#64716d] border border-[#e7e1d5]">
              No participant phone payments submitted yet.
            </div>
          )}
          {data.payments.map((pm) => {
            const isVerified = pm.status === 'Verified';
            return (
              <div key={pm.id} className={`rounded-2xl p-4 sm:p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${!isVerified ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-[#e7e1d5]'}`}>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#143d34]" />
                    <span className="font-bold text-sm">{pm.payer_name}</span>
                    <span className="text-xs text-[#64716d]">({pm.payer_phone})</span>
                    <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${isVerified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-200 text-amber-900'}`}>
                      {pm.status}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm text-[#1d2422]">
                    <strong>{pm.purpose}</strong> {pm.project_title ? `• Project: ${pm.project_title}` : ''} • {pm.branch_name}
                  </div>
                  <div className="text-xs text-[#64716d]">
                    {pm.payment_method} • Code/Ref: <strong>{pm.reference_no || 'N/A'}</strong> • {pm.created_at}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-base font-bold text-[#143d34]">{formatMoney(pm.amount, currency)}</span>
                  {!isVerified && (
                    <button onClick={() => verifyPayment(pm.id)} className="px-3.5 py-2 rounded-xl bg-[#143d34] hover:bg-[#0f2f28] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <CheckCircle2 className="w-4 h-4" /> Verify &amp; Post
                    </button>
                  )}
                  <button onClick={() => deletePayment(pm.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => { setEditingId(null); setForm(emptyPledge()); setShowForm((v) => !v); }} className="px-4 py-2 rounded-xl bg-[#143d34] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> Add Member Pledge
            </button>
          </div>

          {showForm && (
            <form onSubmit={savePledge} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
              <div className="font-bold text-sm flex items-center gap-2"><CreditCard className="w-4 h-4 text-[#143d34]" /> {editingId ? 'Edit Member Pledge' : 'Record Member Pledge'}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input required placeholder="Member Name *" value={form.member_name} onChange={(e) => setForm({ ...form, member_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input required placeholder="Phone Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <select value={form.branch_name} onChange={(e) => setForm({ ...form, branch_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
                </select>
                <input required placeholder="Pledge Purpose" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="number" step="0.01" required placeholder={`Pledged Amount (${currency}) *`} value={form.pledged_amount} onChange={(e) => setForm({ ...form, pledged_amount: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingId ? 'Update Pledge' : 'Save Pledge'}</button>
              </div>
            </form>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {data.pledges.map((pl) => {
              const pct = pl.pledged_amount > 0 ? Math.min(100, Math.round((pl.paid_amount / pl.pledged_amount) * 100)) : 0;
              return (
                <div key={pl.id} className="bg-white rounded-2xl p-4 border border-[#e7e1d5] space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm">{pl.member_name} <span className="text-xs font-normal text-[#64716d]">({pl.phone})</span></div>
                      <div className="text-xs text-[#143d34] font-semibold">{pl.purpose} • {pl.branch_name}</div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => startEditPledge(pl)} className="p-1 text-[#143d34] cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
                      <button onClick={() => deletePledge(pl.id)} className="p-1 text-rose-600 cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[#ece6da] overflow-hidden">
                    <div className="h-full bg-[#143d34]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between text-xs">
                    <span>Paid: <strong className="text-emerald-700">{formatMoney(pl.paid_amount, currency)}</strong></span>
                    <span>Pledged: <strong>{formatMoney(pl.pledged_amount, currency)}</strong> ({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
