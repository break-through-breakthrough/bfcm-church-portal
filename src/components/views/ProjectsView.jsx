import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Hammer, ArrowDownRight, ArrowUpRight, Pencil } from 'lucide-react';
import { apiFetch, formatMoney } from '../../api.js';

export default function ProjectsView({ currency }) {
  const [data, setData] = useState({ projects: [], entries: [] });
  const [branches, setBranches] = useState([]);
  const [showNewProj, setShowNewProj] = useState(false);
  const [editingProjId, setEditingProjId] = useState(null);
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [selectedProjId, setSelectedProjId] = useState(null);

  const [projForm, setProjForm] = useState({
    title: '', description: '', branch_name: 'All Branches', target_amount: '', start_date: new Date().toISOString().slice(0, 10), target_date: '', status: 'Active', is_public: true,
  });
  const [entryForm, setEntryForm] = useState({
    date: new Date().toISOString().slice(0, 10), entry_type: 'Contribution', party_name: '', amount: '', payment_method: 'Mobile Money', reference_no: '', notes: '',
  });

  const load = () => {
    apiFetch('/api/projects').then((res) => {
      setData(res);
      if (!selectedProjId && res.projects.length > 0) setSelectedProjId(res.projects[0].id);
    }).catch(console.error);
    apiFetch('/api/branches').then(setBranches).catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const saveProject = async (e) => {
    e.preventDefault();
    if (editingProjId) {
      await apiFetch(`/api/projects/${editingProjId}`, { method: 'PUT', body: JSON.stringify(projForm) });
    } else {
      await apiFetch('/api/projects', { method: 'POST', body: JSON.stringify(projForm) });
    }
    setEditingProjId(null);
    setProjForm({ title: '', description: '', branch_name: 'All Branches', target_amount: '', start_date: new Date().toISOString().slice(0, 10), target_date: '', status: 'Active', is_public: true });
    setShowNewProj(false);
    load();
  };

  const startEditProj = (p, ev) => {
    ev.stopPropagation();
    setEditingProjId(p.id);
    setProjForm({
      title: p.title, description: p.description || '', branch_name: p.branch_name || 'All Branches',
      target_amount: p.target_amount, start_date: p.start_date || '', target_date: p.target_date || '',
      status: p.status, is_public: Boolean(p.is_public),
    });
    setShowNewProj(true);
  };

  const saveEntry = async (e) => {
    e.preventDefault();
    if (editingEntryId) {
      await apiFetch(`/api/project-entries/${editingEntryId}`, { method: 'PUT', body: JSON.stringify(entryForm) });
    } else if (selectedProjId) {
      await apiFetch(`/api/projects/${selectedProjId}/entries`, { method: 'POST', body: JSON.stringify(entryForm) });
    }
    setEditingEntryId(null);
    setEntryForm({ date: new Date().toISOString().slice(0, 10), entry_type: 'Contribution', party_name: '', amount: '', payment_method: 'Mobile Money', reference_no: '', notes: '' });
    load();
  };

  const startEditEntry = (entry) => {
    setEditingEntryId(entry.id);
    setEntryForm({
      date: entry.date, entry_type: entry.entry_type, party_name: entry.party_name,
      amount: entry.amount, payment_method: entry.payment_method, reference_no: entry.reference_no || '', notes: entry.notes || '',
    });
  };

  const deleteEntry = async (id) => {
    if (!confirm('Delete this project money record?')) return;
    await apiFetch(`/api/project-entries/${id}`, { method: 'DELETE' });
    load();
  };

  const deleteProject = async (id) => {
    if (!confirm('Delete this entire project and its entries?')) return;
    await apiFetch(`/api/projects/${id}`, { method: 'DELETE' });
    setSelectedProjId(null);
    load();
  };

  const selectedEntries = data.entries.filter((e) => e.project_id === selectedProjId);
  const selectedProj = data.projects.find((p) => p.id === selectedProjId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Church Projects &amp; Project Money</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">Track building projects, targets, contributions, and expenses</p>
        </div>
        <button
          onClick={() => { setEditingProjId(null); setShowNewProj((v) => !v); }}
          className="px-4 py-2 rounded-xl bg-[#143d34] hover:bg-[#0f2f28] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Project
        </button>
      </div>

      {showNewProj && (
        <form onSubmit={saveProject} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
          <div className="font-bold text-sm">{editingProjId ? 'Edit Church Project' : 'Create Church Project'}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input required placeholder="Project Title *" value={projForm.title} onChange={(e) => setProjForm({ ...projForm, title: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input type="number" required placeholder={`Target Budget (${currency})`} value={projForm.target_amount} onChange={(e) => setProjForm({ ...projForm, target_amount: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <select value={projForm.branch_name} onChange={(e) => setProjForm({ ...projForm, branch_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
              <option value="All Branches">All Branches</option>
              {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
            </select>
            <select value={projForm.status} onChange={(e) => setProjForm({ ...projForm, status: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
              <option>Active</option><option>Completed</option><option>Paused</option>
            </select>
            <input placeholder="Short Description" value={projForm.description} onChange={(e) => setProjForm({ ...projForm, description: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm sm:col-span-2" />
            <label className="flex items-center gap-2 text-xs font-medium px-2">
              <input type="checkbox" checked={projForm.is_public} onChange={(e) => setProjForm({ ...projForm, is_public: e.target.checked })} />
              Show on Public Church Website
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowNewProj(false); setEditingProjId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingProjId ? 'Update Project' : 'Save Project'}</button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {data.projects.map((p) => {
          const pct = p.target_amount > 0 ? Math.min(100, Math.round((p.raised_amount / p.target_amount) * 100)) : 0;
          const netAvail = (p.raised_amount || 0) - (p.spent_amount || 0);
          const isSelected = selectedProjId === p.id;
          return (
            <div
              key={p.id}
              onClick={() => setSelectedProjId(p.id)}
              className={`bg-white rounded-2xl p-5 border-2 transition cursor-pointer ${isSelected ? 'border-[#143d34] shadow-md' : 'border-[#e7e1d5] hover:border-[#c9973b]'}`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Hammer className="w-4 h-4 text-[#c9973b]" />
                  <h3 className="font-bold text-base">{p.title}</h3>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#e8f0ec] text-[#143d34] font-semibold">{p.status}</span>
                  <button onClick={(ev) => startEditProj(p, ev)} className="p-1 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg" title="Edit project"><Pencil className="w-4 h-4" /></button>
                  <button onClick={(ev) => { ev.stopPropagation(); deleteProject(p.id); }} className="p-1 text-rose-600 hover:bg-rose-50 rounded-lg" title="Delete project"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
              <p className="text-xs text-[#4e5b57] mb-3">{p.description}</p>
              <div className="h-2.5 rounded-full bg-[#ece6da] overflow-hidden mb-3">
                <div className="h-full bg-[#143d34] rounded-full" style={{ width: `${pct}%` }} />
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-[#64716d]">Raised ({pct}%)</div>
                  <div className="font-bold text-emerald-700">{formatMoney(p.raised_amount, currency)}</div>
                </div>
                <div>
                  <div className="text-[#64716d]">Spent</div>
                  <div className="font-bold text-rose-700">{formatMoney(p.spent_amount, currency)}</div>
                </div>
                <div>
                  <div className="text-[#64716d]">Available / Goal</div>
                  <div className="font-bold text-[#143d34]">{formatMoney(netAvail, currency)} / {formatMoney(p.target_amount, currency)}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selectedProj && (
        <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5] shadow-sm space-y-5">
          <div className="border-b border-[#f0ebe0] pb-3">
            <h3 className="font-bold text-base">Project Money Ledger: {selectedProj.title}</h3>
            <p className="text-xs text-[#64716d]">Record or edit contributions received and project expenses paid</p>
          </div>

          <form onSubmit={saveEntry} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 bg-[#faf8f4] p-3.5 rounded-xl border border-[#ece6da]">
            <input type="date" required value={entryForm.date} onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })} className="px-3 py-2 rounded-lg border border-[#dcd4c6] bg-white text-xs sm:text-sm" />
            <select value={entryForm.entry_type} onChange={(e) => setEntryForm({ ...entryForm, entry_type: e.target.value })} className="px-3 py-2 rounded-lg border border-[#dcd4c6] bg-white text-xs sm:text-sm font-semibold">
              <option value="Contribution">+ Contribution</option>
              <option value="Expense">- Expense</option>
            </select>
            <input required placeholder="Contributor / Payee" value={entryForm.party_name} onChange={(e) => setEntryForm({ ...entryForm, party_name: e.target.value })} className="px-3 py-2 rounded-lg border border-[#dcd4c6] bg-white text-xs sm:text-sm" />
            <input type="number" step="0.01" required placeholder={`Amount (${currency})`} value={entryForm.amount} onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })} className="px-3 py-2 rounded-lg border border-[#dcd4c6] bg-white text-xs sm:text-sm" />
            <input placeholder="Ref / Notes" value={entryForm.notes} onChange={(e) => setEntryForm({ ...entryForm, notes: e.target.value })} className="px-3 py-2 rounded-lg border border-[#dcd4c6] bg-white text-xs sm:text-sm" />
            <div className="flex gap-1">
              <button type="submit" className="flex-1 px-3 py-2 rounded-lg bg-[#143d34] text-white text-xs sm:text-sm font-semibold cursor-pointer">
                {editingEntryId ? 'Update' : 'Add Entry'}
              </button>
              {editingEntryId && (
                <button type="button" onClick={() => { setEditingEntryId(null); setEntryForm({ date: new Date().toISOString().slice(0, 10), entry_type: 'Contribution', party_name: '', amount: '', payment_method: 'Mobile Money', reference_no: '', notes: '' }); }} className="px-2 py-2 rounded-lg border border-[#dcd4c6] bg-white text-xs cursor-pointer">
                  ✕
                </button>
              )}
            </div>
          </form>

          <div className="divide-y divide-[#f0ebe0]">
            {selectedEntries.length === 0 && <div className="py-6 text-center text-sm text-[#64716d]">No project transactions recorded yet.</div>}
            {selectedEntries.map((entry) => (
              <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${entry.entry_type === 'Contribution' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {entry.entry_type === 'Contribution' ? <ArrowDownRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                  </div>
                  <div>
                    <div className="font-semibold text-sm">{entry.party_name}</div>
                    <div className="text-xs text-[#64716d]">
                      {entry.date} • {entry.entry_type} • {entry.payment_method} {entry.notes ? `• ${entry.notes}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-bold text-sm ${entry.entry_type === 'Contribution' ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {entry.entry_type === 'Contribution' ? '+' : '-'}{formatMoney(entry.amount, currency)}
                  </span>
                  <button onClick={() => startEditEntry(entry)} className="p-1 text-[#143d34] hover:bg-[#e8f0ec] rounded cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => deleteEntry(entry.id)} className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
