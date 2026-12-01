import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Download, Sparkles, Calendar, Users, Pencil } from 'lucide-react';
import { apiFetch, exportToCsv, formatMoney } from '../../api.js';

const PURPOSES = ['Monthly Dues', 'Youth Camp / Retreat', 'Youth Project', 'Instrument / Media Fund', 'Welfare', 'Offering', 'Other'];

const emptyContrib = () => ({
  date: new Date().toISOString().slice(0, 10), member_name: '', purpose: 'Monthly Dues',
  amount: '', payment_method: 'Mobile Money', reference_no: '', notes: '',
});

const emptyAct = () => ({
  title: '', activity_date: new Date().toISOString().slice(0, 10), location: '', leader: '', description: '', budget: '', status: 'Upcoming',
});

export default function YouthView({ currency }) {
  const [data, setData] = useState({ activities: [], contributions: [], youthMembers: [] });
  const [subTab, setSubTab] = useState('contributions');
  const [showContribForm, setShowContribForm] = useState(false);
  const [editingContribId, setEditingContribId] = useState(null);
  const [showActForm, setShowActForm] = useState(false);
  const [editingActId, setEditingActId] = useState(null);
  const [cForm, setCForm] = useState(emptyContrib());
  const [aForm, setAForm] = useState(emptyAct());

  const load = () => apiFetch('/api/youth').then(setData).catch(console.error);
  useEffect(() => { load(); }, []);

  const startEditContrib = (c) => {
    setEditingContribId(c.id);
    setCForm({
      date: c.date, member_name: c.member_name, purpose: c.purpose,
      amount: c.amount, payment_method: c.payment_method, reference_no: c.reference_no || '', notes: c.notes || '',
    });
    setShowContribForm(true);
  };

  const saveContrib = async (e) => {
    e.preventDefault();
    if (editingContribId) {
      await apiFetch(`/api/youth/contributions/${editingContribId}`, { method: 'PUT', body: JSON.stringify(cForm) });
    } else {
      await apiFetch('/api/youth/contributions', { method: 'POST', body: JSON.stringify(cForm) });
    }
    setEditingContribId(null);
    setCForm(emptyContrib());
    setShowContribForm(false);
    load();
  };

  const deleteContrib = async (id) => {
    if (!confirm('Delete this youth contribution?')) return;
    await apiFetch(`/api/youth/contributions/${id}`, { method: 'DELETE' });
    load();
  };

  const startEditAct = (a) => {
    setEditingActId(a.id);
    setAForm({
      title: a.title, activity_date: a.activity_date, location: a.location || '',
      leader: a.leader || '', description: a.description || '', budget: a.budget || '', status: a.status,
    });
    setShowActForm(true);
  };

  const saveActivity = async (e) => {
    e.preventDefault();
    if (editingActId) {
      await apiFetch(`/api/youth/activities/${editingActId}`, { method: 'PUT', body: JSON.stringify(aForm) });
    } else {
      await apiFetch('/api/youth/activities', { method: 'POST', body: JSON.stringify(aForm) });
    }
    setEditingActId(null);
    setAForm(emptyAct());
    setShowActForm(false);
    load();
  };

  const deleteActivity = async (id) => {
    if (!confirm('Delete this youth activity?')) return;
    await apiFetch(`/api/youth/activities/${id}`, { method: 'DELETE' });
    load();
  };

  const totalContrib = data.contributions.reduce((acc, c) => acc + Number(c.amount || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Youth Department &amp; Contributions</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">Track youth member contributions, fellowship activities, and youth roster</p>
        </div>
        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-[#e7e1d5]">
          <button onClick={() => setSubTab('contributions')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${subTab === 'contributions' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}>Contributions</button>
          <button onClick={() => setSubTab('activities')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${subTab === 'activities' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}>Activities</button>
          <button onClick={() => setSubTab('members')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${subTab === 'members' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}>Youth ({data.youthMembers.length})</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#143d34] text-white rounded-2xl p-4">
          <div className="text-xs text-[#d6e5df]">Total Youth Contributions</div>
          <div className="text-xl font-bold mt-1">{formatMoney(totalContrib, currency)}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#e7e1d5]">
          <div className="text-xs text-[#64716d]">Contribution Entries</div>
          <div className="text-xl font-bold mt-1">{data.contributions.length}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#e7e1d5]">
          <div className="text-xs text-[#64716d]">Youth Activities</div>
          <div className="text-xl font-bold mt-1">{data.activities.length}</div>
        </div>
      </div>

      {subTab === 'contributions' && (
        <div className="space-y-4">
          <div className="flex justify-end gap-2">
            <button onClick={() => exportToCsv('youth-contributions.csv', data.contributions)} className="px-3.5 py-2 rounded-xl bg-white border border-[#e7e1d5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button onClick={() => { setEditingContribId(null); setCForm(emptyContrib()); setShowContribForm((v) => !v); }} className="px-4 py-2 rounded-xl bg-[#143d34] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> Record Youth Contribution
            </button>
          </div>

          {showContribForm && (
            <form onSubmit={saveContrib} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
              <div className="font-bold text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#c9973b]" /> {editingContribId ? 'Edit Youth Contribution' : 'New Youth Contribution'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input type="date" required value={cForm.date} onChange={(e) => setCForm({ ...cForm, date: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input required placeholder="Youth Member Name *" value={cForm.member_name} onChange={(e) => setCForm({ ...cForm, member_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <select value={cForm.purpose} onChange={(e) => setCForm({ ...cForm, purpose: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  {PURPOSES.map((p) => <option key={p}>{p}</option>)}
                </select>
                <input type="number" step="0.01" required placeholder={`Amount (${currency}) *`} value={cForm.amount} onChange={(e) => setCForm({ ...cForm, amount: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <select value={cForm.payment_method} onChange={(e) => setCForm({ ...cForm, payment_method: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  <option>Mobile Money</option><option>Cash</option><option>Bank Transfer</option>
                </select>
                <input placeholder="Ref / Notes" value={cForm.notes} onChange={(e) => setCForm({ ...cForm, notes: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setShowContribForm(false); setEditingContribId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingContribId ? 'Update Contribution' : 'Save Contribution'}</button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-[#e7e1d5] divide-y divide-[#f0ebe0]">
            {data.contributions.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm">{c.member_name}</div>
                  <div className="text-xs text-[#64716d]">{c.date} • <span className="font-medium text-[#143d34]">{c.purpose}</span> • {c.payment_method} {c.notes ? `• ${c.notes}` : ''}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-emerald-700">{formatMoney(c.amount, currency)}</span>
                  <button onClick={() => startEditContrib(c)} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => deleteContrib(c.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'activities' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => { setEditingActId(null); setAForm(emptyAct()); setShowActForm((v) => !v); }} className="px-4 py-2 rounded-xl bg-[#143d34] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> Add Youth Activity
            </button>
          </div>

          {showActForm && (
            <form onSubmit={saveActivity} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
              <div className="font-bold text-sm flex items-center gap-2"><Calendar className="w-4 h-4 text-[#143d34]" /> {editingActId ? 'Edit Youth Activity' : 'New Youth Activity'}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input required placeholder="Activity Title *" value={aForm.title} onChange={(e) => setAForm({ ...aForm, title: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="date" required value={aForm.activity_date} onChange={(e) => setAForm({ ...aForm, activity_date: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Location" value={aForm.location} onChange={(e) => setAForm({ ...aForm, location: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Leader in Charge" value={aForm.leader} onChange={(e) => setAForm({ ...aForm, leader: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="number" placeholder={`Budget (${currency})`} value={aForm.budget} onChange={(e) => setAForm({ ...aForm, budget: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <select value={aForm.status} onChange={(e) => setAForm({ ...aForm, status: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  <option>Upcoming</option><option>Completed</option><option>Cancelled</option>
                </select>
                <input placeholder="Description" value={aForm.description} onChange={(e) => setAForm({ ...aForm, description: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm sm:col-span-2 lg:col-span-3" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setShowActForm(false); setEditingActId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingActId ? 'Update Activity' : 'Save Activity'}</button>
              </div>
            </form>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {data.activities.map((a) => (
              <div key={a.id} className="bg-white rounded-2xl p-4 border border-[#e7e1d5] flex justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{a.title}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#e8f0ec] text-[#143d34] font-semibold">{a.status}</span>
                  </div>
                  <div className="text-xs text-[#64716d] mt-1">{a.activity_date} • {a.location} • Lead: {a.leader}</div>
                  <p className="text-xs text-[#4e5b57] mt-1.5">{a.description}</p>
                  {a.budget > 0 && <div className="text-xs font-semibold text-[#c9973b] mt-1">Budget: {formatMoney(a.budget, currency)}</div>}
                </div>
                <div className="flex gap-1 self-start">
                  <button onClick={() => startEditAct(a)} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => deleteActivity(a.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'members' && (
        <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5]">
          <div className="flex items-center gap-2 font-bold text-sm mb-3"><Users className="w-4 h-4 text-[#143d34]" /> Youth Members from Church Register</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.youthMembers.map((m) => (
              <div key={m.id} className="p-3.5 rounded-xl bg-[#faf8f4] border border-[#ece6da]">
                <div className="font-semibold text-sm">{m.full_name}</div>
                <div className="text-xs text-[#64716d]">{m.phone || 'No phone'} • {m.branch_name || m.residence}</div>
                {m.notes && <div className="text-xs text-[#143d34] mt-1">{m.notes}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
