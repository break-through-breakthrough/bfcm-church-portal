import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Building2, MapPin, Phone, Clock, Pencil, Smartphone } from 'lucide-react';
import { apiFetch } from '../../api.js';

const emptyBranch = () => ({
  branch_name: '',
  location: '',
  pastor_in_charge: '',
  phone: '',
  service_times: 'Sundays 9:00 AM & Wed 5:30 PM',
  is_headquarters: false,
  mpesa_phone: '',
  mpesa_till: '',
  mpesa_business_no: '',
  mpesa_account_no: '',
  notes: '',
});

export default function BranchesView() {
  const [branches, setBranches] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyBranch());

  const load = () => apiFetch('/api/branches').then(setBranches).catch(console.error);
  useEffect(() => { load(); }, []);

  const startEdit = (b) => {
    setEditingId(b.id);
    setForm({
      branch_name: b.branch_name,
      location: b.location || '',
      pastor_in_charge: b.pastor_in_charge || '',
      phone: b.phone || '',
      service_times: b.service_times || '',
      is_headquarters: Boolean(b.is_headquarters),
      mpesa_phone: b.mpesa_phone || '',
      mpesa_till: b.mpesa_till || '',
      mpesa_business_no: b.mpesa_business_no || '',
      mpesa_account_no: b.mpesa_account_no || '',
      notes: b.notes || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId) {
      await apiFetch(`/api/branches/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
    } else {
      await apiFetch('/api/branches', { method: 'POST', body: JSON.stringify(form) });
    }
    setEditingId(null);
    setForm(emptyBranch());
    setShowForm(false);
    load();
  };

  const handleDelete = async (id) => {
    if (!confirm('Remove this church branch?')) return;
    await apiFetch(`/api/branches/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">BFCM Church Branches &amp; Accounts</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">Manage branches under BIBLE FAITH COVENANT MINISTRIES and each branch&apos;s own M-Pesa accounts</p>
        </div>
        <button
          onClick={() => { setEditingId(null); setForm(emptyBranch()); setShowForm((v) => !v); }}
          className="px-4 py-2 rounded-xl bg-[#143d34] hover:bg-[#0f2f28] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Church Branch
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-4">
          <div className="font-bold text-sm flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#143d34]" /> {editingId ? 'Edit BFCM Branch & M-Pesa Accounts' : 'Register New BFCM Branch'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input required placeholder="Branch Name *" value={form.branch_name} onChange={(e) => setForm({ ...form, branch_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input placeholder="Location / Town / Estate" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input placeholder="Pastor in Charge" value={form.pastor_in_charge} onChange={(e) => setForm({ ...form, pastor_in_charge: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input placeholder="Branch Contact Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input placeholder="Service Times" value={form.service_times} onChange={(e) => setForm({ ...form, service_times: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <label className="flex items-center gap-2 text-xs font-semibold px-2">
              <input type="checkbox" checked={form.is_headquarters} onChange={(e) => setForm({ ...form, is_headquarters: e.target.checked })} />
              Headquarters Branch
            </label>
          </div>

          <div className="p-4 rounded-xl bg-[#f5f8f6] border border-[#d6e5df] space-y-3">
            <div className="text-xs font-bold text-[#143d34] flex items-center gap-1.5">
              <Smartphone className="w-4 h-4" /> This Branch&apos;s M-Pesa Accounts (Shown automatically when members select this church)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input placeholder="M-Pesa Phone No. (Send Money)" value={form.mpesa_phone} onChange={(e) => setForm({ ...form, mpesa_phone: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-white text-sm" />
              <input placeholder="M-Pesa Till No. (Buy Goods)" value={form.mpesa_till} onChange={(e) => setForm({ ...form, mpesa_till: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-white text-sm" />
              <input placeholder="Business No. (Paybill)" value={form.mpesa_business_no} onChange={(e) => setForm({ ...form, mpesa_business_no: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-white text-sm" />
              <input placeholder="Paybill Account Name/No." value={form.mpesa_account_no} onChange={(e) => setForm({ ...form, mpesa_account_no: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-white text-sm" />
            </div>
          </div>

          <input placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingId ? 'Update Branch' : 'Save Branch'}</button>
          </div>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {branches.map((b) => (
          <div key={b.id} className="bg-white rounded-2xl p-5 border border-[#e7e1d5] shadow-sm flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-bold text-base">{b.branch_name}</h3>
                {b.is_headquarters ? <span className="px-2 py-0.5 rounded-full bg-[#c9973b]/20 text-[#8a6216] text-[11px] font-bold">HQ</span> : null}
              </div>
              <div className="text-xs text-[#4e5b57] flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#143d34]" /> {b.location || 'No location'}</div>
              <div className="text-xs text-[#4e5b57]">Pastor: <strong>{b.pastor_in_charge || 'Unassigned'}</strong></div>
              <div className="text-xs text-[#64716d] flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {b.service_times}</div>
              {b.phone && <div className="text-xs text-[#143d34] font-semibold flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> {b.phone}</div>}

              {(b.mpesa_phone || b.mpesa_till || b.mpesa_business_no) && (
                <div className="mt-2 p-2.5 rounded-xl bg-[#f5f8f6] border border-[#d6e5df] text-[11px] space-y-0.5">
                  <div className="font-bold text-[#143d34]">Branch M-Pesa Accounts:</div>
                  {b.mpesa_phone && <div>Phone: <strong>{b.mpesa_phone}</strong></div>}
                  {b.mpesa_till && <div>Till: <strong>{b.mpesa_till}</strong></div>}
                  {b.mpesa_business_no && <div>Paybill: <strong>{b.mpesa_business_no}</strong> {b.mpesa_account_no ? `• Acc: ${b.mpesa_account_no}` : ''}</div>}
                </div>
              )}

              {b.notes && <div className="text-xs text-[#64716d] italic">{b.notes}</div>}
            </div>
            <div className="flex justify-end gap-1 pt-2 border-t border-[#f0ebe0]">
              <button onClick={() => startEdit(b)} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit Branch & Accounts"><Pencil className="w-4 h-4" /></button>
              <button onClick={() => handleDelete(b.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete Branch"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
