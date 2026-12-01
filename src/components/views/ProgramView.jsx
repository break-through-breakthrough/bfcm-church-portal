import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Calendar, Printer, Flame, Pencil } from 'lucide-react';
import { apiFetch, MONTHS } from '../../api.js';

const DEPTS = ['All Church', 'Youth', 'Sunday School', 'Worship', 'Leadership', 'Women', 'Men', 'Outreach'];
const STATUSES = ['Planned', 'In Progress', 'Completed', 'Postponed'];

const emptyProg = (urgent = false) => ({
  start_date: new Date().toISOString().slice(0, 10), end_date: '', title: '',
  department: 'All Church', branch_name: 'All Branches', location: 'Main Sanctuary',
  lead_person: '', description: '', status: urgent ? 'In Progress' : 'Planned', is_public: true, is_urgent: urgent,
});

export default function ProgramView() {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [deptFilter, setDeptFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyProg());

  const load = () => {
    apiFetch('/api/programs').then(setRows).catch(console.error);
    apiFetch('/api/branches').then(setBranches).catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const openNew = (urgent = false) => {
    setEditingId(null);
    setForm(emptyProg(urgent));
    setShowForm(true);
  };

  const startEdit = (ev) => {
    setEditingId(ev.id);
    setForm({
      start_date: ev.start_date, end_date: ev.end_date || '', title: ev.title,
      department: ev.department, branch_name: ev.branch_name || 'All Branches',
      location: ev.location || '', lead_person: ev.lead_person || '',
      description: ev.description || '', status: ev.status,
      is_public: Boolean(ev.is_public), is_urgent: Boolean(ev.is_urgent),
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId) {
      await apiFetch(`/api/programs/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
    } else {
      await apiFetch('/api/programs', { method: 'POST', body: JSON.stringify(form) });
    }
    setEditingId(null);
    setForm(emptyProg());
    setShowForm(false);
    load();
  };

  const updateStatus = async (item, newStatus) => {
    await apiFetch(`/api/programs/${item.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...item, status: newStatus }),
    });
    load();
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this program item?')) return;
    await apiFetch(`/api/programs/${id}`, { method: 'DELETE' });
    load();
  };

  const filtered = deptFilter === 'All' ? rows : rows.filter((r) => r.department === deptFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Yearly &amp; Erupting Programs</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">Manage the annual calendar and add urgent / newly erupting programs at any time</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button onClick={() => window.print()} className="px-3 py-2 rounded-xl bg-white border border-[#e7e1d5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Printer className="w-4 h-4" /> Print
          </button>
          <button onClick={() => openNew(true)} className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Flame className="w-4 h-4" /> Add Erupting / Urgent Program
          </button>
          <button onClick={() => openNew(false)} className="px-4 py-2 rounded-xl bg-[#143d34] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Add Yearly Event
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3 no-print">
          <div className="font-bold text-sm flex items-center gap-2">
            {form.is_urgent ? <Flame className="w-4 h-4 text-amber-600" /> : <Calendar className="w-4 h-4 text-[#143d34]" />}
            {editingId ? 'Edit Program Event' : (form.is_urgent ? 'Add Erupting / Urgent Special Program' : 'Add Event to Yearly Program')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input required placeholder="Event / Program Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input type="date" placeholder="End Date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
              {DEPTS.map((d) => <option key={d}>{d}</option>)}
            </select>
            <select value={form.branch_name} onChange={(e) => setForm({ ...form, branch_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
              <option value="All Branches">All Branches</option>
              {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
            </select>
            <input placeholder="Location / Venue" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input placeholder="Lead Person / Coordinator" value={form.lead_person} onChange={(e) => setForm({ ...form, lead_person: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input placeholder="Description / Details" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm sm:col-span-2" />
            <label className="flex items-center gap-2 text-xs font-semibold px-2 text-amber-800">
              <input type="checkbox" checked={form.is_urgent} onChange={(e) => setForm({ ...form, is_urgent: e.target.checked })} />
              Mark as Urgent / Erupting Program (Highlights at Top)
            </label>
            <label className="flex items-center gap-2 text-xs font-medium px-2">
              <input type="checkbox" checked={form.is_public} onChange={(e) => setForm({ ...form, is_public: e.target.checked })} />
              Visible on Participant Website
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingId ? 'Update Program' : 'Save Program'}</button>
          </div>
        </form>
      )}

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 no-print">
        {['All', ...DEPTS].map((d) => (
          <button key={d} onClick={() => setDeptFilter(d)} className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${deptFilter === d ? 'bg-[#143d34] text-white' : 'bg-white border border-[#e7e1d5] text-[#4e5b57]'}`}>
            {d}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((ev) => (
          <div key={ev.id} className={`rounded-2xl p-4 sm:p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${ev.is_urgent ? 'bg-amber-50 border-amber-400' : 'bg-white border-[#e7e1d5]'}`}>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {ev.is_urgent ? <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[11px] font-bold">ERUPTING / URGENT</span> : null}
                <span className="text-xs font-bold uppercase text-[#c9973b]">{MONTHS[(ev.month || 1) - 1]} {ev.year}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#e8f0ec] text-[#143d34] font-semibold">{ev.department}</span>
                <span className="text-xs text-[#64716d]">{ev.branch_name || 'All Branches'}</span>
              </div>
              <h3 className="font-bold text-base">{ev.title}</h3>
              <p className="text-xs sm:text-sm text-[#4e5b57]">{ev.description}</p>
              <div className="text-xs text-[#64716d]">
                {ev.start_date}{ev.end_date && ev.end_date !== ev.start_date ? ` to ${ev.end_date}` : ''} • {ev.location} {ev.lead_person ? `• Lead: ${ev.lead_person}` : ''}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 no-print">
              <select value={ev.status} onChange={(e) => updateStatus(ev, e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[#dcd4c6] bg-white text-xs font-semibold">
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
              <button onClick={() => startEdit(ev)} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
              <button onClick={() => handleDelete(ev.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
