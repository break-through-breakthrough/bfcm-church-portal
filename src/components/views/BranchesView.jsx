import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Building2, MapPin, Phone, Clock, Pencil } from 'lucide-react';
import { apiFetch } from '../../api.js';

const emptyBranch = () => ({
  branch_name: '', location: '', pastor_in_charge: '', phone: '',
  service_times: 'Sundays 9:00 AM & Wed 5:30 PM', is_headquarters: false, notes: '',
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
      branch_name: b.branch_name, location: b.location || '', pastor_in_charge: b.pastor_in_charge || '',
      phone: b.phone || '', service_times: b.service_times || '', is_headquarters: Boolean(b.is_headquarters), notes: b.notes || '',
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
          <h2 className="text-xl font-bold">BFCM Church Branches</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">Manage all branches under BIBLE FAITH COVENANT MINISTRIES</p>
        </div>
        <button
          onClick={() => { setEditingId(null); setForm(emptyBranch()); setShowForm((v) => !v); }}
          className="px-4 py-2 rounded-xl bg-[#143d34] hover:bg-[#0f2f28] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Church Branch
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
          <div className="font-bold text-sm flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#143d34]" /> {editingId ? 'Edit BFCM Branch' : 'Register New BFCM Branch'}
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
            <input placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm sm:col-span-2 lg:col-span-3" />
          </div>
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
              {b.notes && <div className="text-xs text-[#64716d] italic">{b.notes}</div>}
            </div>
            <div className="flex justify-end gap-1 pt-2 border-t border-[#f0ebe0]">
              <button onClick={() => startEdit(b)} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit Branch"><Pencil className="w-4 h-4" /></button>
              <button onClick={() => handleDelete(b.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete Branch"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
