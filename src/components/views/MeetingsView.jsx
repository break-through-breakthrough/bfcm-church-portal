import React, { useEffect, useState } from 'react';
import { Plus, Trash2, FileText, Printer, Search, Pencil } from 'lucide-react';
import { apiFetch } from '../../api.js';

const MEETING_TYPES = ['Church Board', 'General Congregation', 'Youth Committee', 'Sunday School Teachers', 'Building Committee', 'Finance Committee', 'Other'];

const emptyMeeting = () => ({
  meeting_date: new Date().toISOString().slice(0, 10),
  title: '', meeting_type: 'Church Board', branch_name: 'BFCM Headquarters Sanctuary',
  chairperson: '', secretary: '', attendees: '', agenda: '', discussions: '', resolutions: '', action_items: '', next_meeting_date: '',
});

export default function MeetingsView() {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyMeeting());

  const load = () => {
    apiFetch('/api/meetings').then(setRows).catch(console.error);
    apiFetch('/api/branches').then(setBranches).catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const startEdit = (m) => {
    setEditingId(m.id);
    setForm({
      meeting_date: m.meeting_date, title: m.title, meeting_type: m.meeting_type,
      branch_name: m.branch_name || 'BFCM Headquarters Sanctuary',
      chairperson: m.chairperson || '', secretary: m.secretary || '', attendees: m.attendees || '',
      agenda: m.agenda || '', discussions: m.discussions || '', resolutions: m.resolutions || '',
      action_items: m.action_items || '', next_meeting_date: m.next_meeting_date || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (editingId) {
      await apiFetch(`/api/meetings/${editingId}`, { method: 'PUT', body: JSON.stringify(form) });
    } else {
      await apiFetch('/api/meetings', { method: 'POST', body: JSON.stringify(form) });
    }
    setEditingId(null);
    setForm(emptyMeeting());
    setShowForm(false);
    load();
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this meeting record?')) return;
    await apiFetch(`/api/meetings/${id}`, { method: 'DELETE' });
    load();
  };

  const filtered = rows.filter((m) => {
    const q = search.toLowerCase();
    return !q || m.title.toLowerCase().includes(q) || m.meeting_type.toLowerCase().includes(q) || (m.discussions || '').toLowerCase().includes(q) || (m.resolutions || '').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Discussed Meetings &amp; Minutes</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">Keep official records of agendas, discussions, resolutions, and action items</p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button onClick={() => window.print()} className="px-3.5 py-2 rounded-xl bg-white border border-[#e7e1d5] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Printer className="w-4 h-4" /> Print Minutes
          </button>
          <button onClick={() => { setEditingId(null); setForm(emptyMeeting()); setShowForm((v) => !v); }} className="px-4 py-2 rounded-xl bg-[#143d34] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Record Meeting
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3 no-print">
          <div className="font-bold text-sm flex items-center gap-2"><FileText className="w-4 h-4 text-[#143d34]" /> {editingId ? 'Edit Meeting Minutes' : 'Record New Meeting & Minutes'}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input required placeholder="Meeting Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input type="date" required value={form.meeting_date} onChange={(e) => setForm({ ...form, meeting_date: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <select value={form.meeting_type} onChange={(e) => setForm({ ...form, meeting_type: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
              {MEETING_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
            <select value={form.branch_name} onChange={(e) => setForm({ ...form, branch_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
              {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
            </select>
            <input placeholder="Chairperson" value={form.chairperson} onChange={(e) => setForm({ ...form, chairperson: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input placeholder="Secretary" value={form.secretary} onChange={(e) => setForm({ ...form, secretary: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input type="date" title="Next Meeting Date" value={form.next_meeting_date} onChange={(e) => setForm({ ...form, next_meeting_date: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input placeholder="Attendees (comma separated)" value={form.attendees} onChange={(e) => setForm({ ...form, attendees: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm sm:col-span-2" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <textarea rows={3} placeholder="Agenda Items..." value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <textarea rows={3} placeholder="Key Discussions..." value={form.discussions} onChange={(e) => setForm({ ...form, discussions: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <textarea rows={3} placeholder="Resolutions & Decisions Agreed..." value={form.resolutions} onChange={(e) => setForm({ ...form, resolutions: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <textarea rows={3} placeholder="Action Items & Responsible Persons..." value={form.action_items} onChange={(e) => setForm({ ...form, action_items: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingId ? 'Update Minutes' : 'Save Meeting Minutes'}</button>
          </div>
        </form>
      )}

      <div className="relative no-print">
        <Search className="w-4 h-4 text-[#64716d] absolute left-3 top-1/2 -translate-y-1/2" />
        <input placeholder="Search meeting title, committee, discussions, or resolutions..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#e7e1d5] text-sm" />
      </div>

      <div className="space-y-4">
        {filtered.map((m) => (
          <div key={m.id} className="bg-white rounded-2xl p-5 border border-[#e7e1d5] shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-3 border-b border-[#f0ebe0] pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#e8f0ec] text-[#143d34] font-semibold">{m.meeting_type}</span>
                  <span className="text-xs text-[#64716d]">{m.meeting_date} • {m.branch_name}</span>
                  {m.next_meeting_date && <span className="text-xs text-[#c9973b] font-medium">Next: {m.next_meeting_date}</span>}
                </div>
                <h3 className="font-bold text-lg">{m.title}</h3>
                <div className="text-xs text-[#64716d] mt-0.5">Chair: {m.chairperson || 'N/A'} • Sec: {m.secretary || 'N/A'}</div>
              </div>
              <div className="flex gap-1 no-print">
                <button onClick={() => startEdit(m)} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
                <button onClick={() => handleDelete(m.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>

            {m.attendees && <div className="text-xs text-[#4e5b57]"><strong className="text-[#143d34]">Attendees:</strong> {m.attendees}</div>}

            <div className="grid gap-3 md:grid-cols-2 text-xs sm:text-sm">
              {m.agenda && <div className="p-3 rounded-xl bg-[#faf8f4] border border-[#ece6da]"><div className="font-bold text-xs uppercase tracking-wider text-[#64716d] mb-1">Agenda</div><p className="whitespace-pre-line">{m.agenda}</p></div>}
              {m.discussions && <div className="p-3 rounded-xl bg-[#faf8f4] border border-[#ece6da]"><div className="font-bold text-xs uppercase tracking-wider text-[#64716d] mb-1">Discussions</div><p className="whitespace-pre-line">{m.discussions}</p></div>}
              {m.resolutions && <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70"><div className="font-bold text-xs uppercase tracking-wider text-emerald-800 mb-1">Resolutions &amp; Decisions</div><p className="whitespace-pre-line">{m.resolutions}</p></div>}
              {m.action_items && <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70"><div className="font-bold text-xs uppercase tracking-wider text-amber-800 mb-1">Action Items</div><p className="whitespace-pre-line">{m.action_items}</p></div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
