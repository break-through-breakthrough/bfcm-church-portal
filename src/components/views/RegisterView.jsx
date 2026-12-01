import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Search, Users, ClipboardCheck, Download, Pencil } from 'lucide-react';
import { apiFetch, exportToCsv } from '../../api.js';

const DEPARTMENTS = ['General', 'Youth', 'Sunday School', 'Choir & Worship', 'Ushering', 'Women', 'Men', 'Media'];

const emptyMember = () => ({
  full_name: '', phone: '', email: '', gender: 'Female', age_group: 'Adult',
  department: 'General', branch_name: 'BFCM Headquarters Sanctuary', membership_status: 'Active',
  baptized: 'Yes', residence: '', join_date: new Date().toISOString().slice(0, 10), notes: '',
});

const emptyAtt = () => ({
  service_date: new Date().toISOString().slice(0, 10),
  service_name: 'Main Covenant Service', branch_name: 'BFCM Headquarters Sanctuary',
  men_count: '', women_count: '', youth_count: '', children_count: '', visitors_count: '', notes: '',
});

export default function RegisterView() {
  const [subTab, setSubTab] = useState('members');
  const [members, setMembers] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [branches, setBranches] = useState([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [showAttForm, setShowAttForm] = useState(false);
  const [editingAttId, setEditingAttId] = useState(null);
  const [mForm, setMForm] = useState(emptyMember());
  const [aForm, setAForm] = useState(emptyAtt());

  const load = () => {
    apiFetch('/api/members').then(setMembers).catch(console.error);
    apiFetch('/api/attendance').then(setAttendance).catch(console.error);
    apiFetch('/api/branches').then(setBranches).catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const startEditMember = (m) => {
    setEditingMemberId(m.id);
    setMForm({
      full_name: m.full_name, phone: m.phone || '', email: m.email || '', gender: m.gender || 'Female',
      age_group: m.age_group || 'Adult', department: m.department || 'General',
      branch_name: m.branch_name || 'BFCM Headquarters Sanctuary', membership_status: m.membership_status || 'Active',
      baptized: m.baptized || 'Yes', residence: m.residence || '', join_date: m.join_date || '', notes: m.notes || '',
    });
    setShowMemberForm(true);
  };

  const saveMember = async (e) => {
    e.preventDefault();
    if (editingMemberId) {
      await apiFetch(`/api/members/${editingMemberId}`, { method: 'PUT', body: JSON.stringify(mForm) });
    } else {
      await apiFetch('/api/members', { method: 'POST', body: JSON.stringify(mForm) });
    }
    setEditingMemberId(null);
    setMForm(emptyMember());
    setShowMemberForm(false);
    load();
  };

  const deleteMember = async (id) => {
    if (!confirm('Remove this member from the register?')) return;
    await apiFetch(`/api/members/${id}`, { method: 'DELETE' });
    load();
  };

  const startEditAtt = (a) => {
    setEditingAttId(a.id);
    setAForm({
      service_date: a.service_date, service_name: a.service_name,
      branch_name: a.branch_name || 'BFCM Headquarters Sanctuary',
      men_count: a.men_count, women_count: a.women_count, youth_count: a.youth_count,
      children_count: a.children_count, visitors_count: a.visitors_count, notes: a.notes || '',
    });
    setShowAttForm(true);
  };

  const saveAttendance = async (e) => {
    e.preventDefault();
    if (editingAttId) {
      await apiFetch(`/api/attendance/${editingAttId}`, { method: 'PUT', body: JSON.stringify(aForm) });
    } else {
      await apiFetch('/api/attendance', { method: 'POST', body: JSON.stringify(aForm) });
    }
    setEditingAttId(null);
    setAForm(emptyAtt());
    setShowAttForm(false);
    load();
  };

  const deleteAttendance = async (id) => {
    if (!confirm('Delete this attendance record?')) return;
    await apiFetch(`/api/attendance/${id}`, { method: 'DELETE' });
    load();
  };

  const filteredMembers = members.filter((m) => {
    const matchDept = deptFilter === 'All' || m.department === deptFilter;
    const q = search.toLowerCase();
    const matchQ = !q || m.full_name.toLowerCase().includes(q) || (m.phone || '').toLowerCase().includes(q) || (m.residence || '').toLowerCase().includes(q);
    return matchDept && matchQ;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Church Register &amp; Attendance</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">Manage the church membership directory and service attendance counts</p>
        </div>
        <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-[#e7e1d5]">
          <button onClick={() => setSubTab('members')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${subTab === 'members' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}>
            <Users className="w-3.5 h-3.5" /> Members ({members.length})
          </button>
          <button onClick={() => setSubTab('attendance')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${subTab === 'attendance' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}>
            <ClipboardCheck className="w-3.5 h-3.5" /> Attendance ({attendance.length})
          </button>
        </div>
      </div>

      {subTab === 'members' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-1 gap-2 min-w-[240px]">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#64716d] absolute left-3 top-1/2 -translate-y-1/2" />
                <input placeholder="Search member name, phone, residence..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#e7e1d5] text-sm" />
              </div>
              <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="px-3 py-2 rounded-xl bg-white border border-[#e7e1d5] text-sm">
                <option value="All">All Depts</option>
                {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div className="flex gap-2">
              <button onClick={() => exportToCsv('church-members-register.csv', filteredMembers)} className="px-3 py-2 rounded-xl bg-white border border-[#e7e1d5] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                <Download className="w-4 h-4" /> CSV
              </button>
              <button onClick={() => { setEditingMemberId(null); setMForm(emptyMember()); setShowMemberForm((v) => !v); }} className="px-4 py-2 rounded-xl bg-[#143d34] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Plus className="w-4 h-4" /> Register Member
              </button>
            </div>
          </div>

          {showMemberForm && (
            <form onSubmit={saveMember} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
              <div className="font-bold text-sm">{editingMemberId ? 'Edit Member Details' : 'Add Member to Church Register'}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input required placeholder="Full Name *" value={mForm.full_name} onChange={(e) => setMForm({ ...mForm, full_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Phone Number" value={mForm.phone} onChange={(e) => setMForm({ ...mForm, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <select value={mForm.branch_name} onChange={(e) => setMForm({ ...mForm, branch_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
                </select>
                <select value={mForm.gender} onChange={(e) => setMForm({ ...mForm, gender: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  <option>Female</option><option>Male</option>
                </select>
                <select value={mForm.age_group} onChange={(e) => setMForm({ ...mForm, age_group: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  <option>Adult</option><option>Youth</option><option>Sunday School</option>
                </select>
                <select value={mForm.department} onChange={(e) => setMForm({ ...mForm, department: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
                </select>
                <select value={mForm.membership_status} onChange={(e) => setMForm({ ...mForm, membership_status: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  <option>Active</option><option>Visitor</option><option>New Convert</option><option>Inactive</option>
                </select>
                <input placeholder="Residence / Estate" value={mForm.residence} onChange={(e) => setMForm({ ...mForm, residence: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Role / Notes" value={mForm.notes} onChange={(e) => setMForm({ ...mForm, notes: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm sm:col-span-2 lg:col-span-4" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setShowMemberForm(false); setEditingMemberId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingMemberId ? 'Update Member' : 'Save Member'}</button>
              </div>
            </form>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMembers.map((m) => (
              <div key={m.id} className="bg-white rounded-2xl p-4 border border-[#e7e1d5] flex items-start justify-between gap-2 shadow-sm">
                <div className="space-y-1">
                  <div className="font-bold text-sm">{m.full_name}</div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#e8f0ec] text-[#143d34] font-semibold">{m.department}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#f5f1e8] text-[#4e5b57]">{m.age_group}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-800">{m.membership_status}</span>
                  </div>
                  <div className="text-xs text-[#64716d]">{m.phone || 'No phone'} • {m.branch_name || m.residence}</div>
                  {m.notes && <div className="text-xs text-[#4e5b57] italic">{m.notes}</div>}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => startEditMember(m)} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => deleteMember(m.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => { setEditingAttId(null); setAForm(emptyAtt()); setShowAttForm((v) => !v); }} className="px-4 py-2 rounded-xl bg-[#143d34] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> Log Service Attendance
            </button>
          </div>

          {showAttForm && (
            <form onSubmit={saveAttendance} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
              <div className="font-bold text-sm">{editingAttId ? 'Edit Attendance Record' : 'Record Service Attendance'}</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <input type="date" required value={aForm.service_date} onChange={(e) => setAForm({ ...aForm, service_date: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input required placeholder="Service Name" value={aForm.service_name} onChange={(e) => setAForm({ ...aForm, service_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm col-span-1 sm:col-span-2" />
                <select value={aForm.branch_name} onChange={(e) => setAForm({ ...aForm, branch_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm col-span-2 sm:col-span-1">
                  {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
                </select>
                <input type="number" placeholder="Men" value={aForm.men_count} onChange={(e) => setAForm({ ...aForm, men_count: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="number" placeholder="Women" value={aForm.women_count} onChange={(e) => setAForm({ ...aForm, women_count: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="number" placeholder="Youth" value={aForm.youth_count} onChange={(e) => setAForm({ ...aForm, youth_count: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="number" placeholder="Children" value={aForm.children_count} onChange={(e) => setAForm({ ...aForm, children_count: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="number" placeholder="Visitors" value={aForm.visitors_count} onChange={(e) => setAForm({ ...aForm, visitors_count: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Notes" value={aForm.notes} onChange={(e) => setAForm({ ...aForm, notes: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm col-span-2 sm:col-span-3" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setShowAttForm(false); setEditingAttId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingAttId ? 'Update Attendance' : 'Save Attendance'}</button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {attendance.map((a) => (
              <div key={a.id} className="bg-white rounded-2xl p-4 border border-[#e7e1d5] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm">{a.service_name} <span className="text-xs font-normal text-[#64716d]">• {a.service_date} • {a.branch_name}</span></div>
                  <div className="text-xs text-[#4e5b57] mt-1 flex flex-wrap gap-3">
                    <span>Men: <strong>{a.men_count}</strong></span>
                    <span>Women: <strong>{a.women_count}</strong></span>
                    <span>Youth: <strong>{a.youth_count}</strong></span>
                    <span>Children: <strong>{a.children_count}</strong></span>
                    <span>Visitors: <strong>{a.visitors_count}</strong></span>
                  </div>
                  {a.notes && <div className="text-xs text-[#64716d] mt-1">{a.notes}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <div className="px-3 py-1.5 rounded-xl bg-[#143d34] text-white text-xs font-bold">Total: {a.total_count}</div>
                  <button onClick={() => startEditAtt(a)} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => deleteAttendance(a.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
