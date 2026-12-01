import React, { useEffect, useState } from 'react';
import { Plus, Trash2, BookOpen, Baby, Users, Pencil } from 'lucide-react';
import { apiFetch, formatMoney } from '../../api.js';

export default function SundaySchoolView({ currency }) {
  const [data, setData] = useState({ classes: [], children: [], sessions: [] });
  const [subTab, setSubTab] = useState('sessions');
  const [showSessForm, setShowSessForm] = useState(false);
  const [editingSessId, setEditingSessId] = useState(null);
  const [showChildForm, setShowChildForm] = useState(false);
  const [editingChildId, setEditingChildId] = useState(null);
  const [showClassForm, setShowClassForm] = useState(false);
  const [editingClassId, setEditingClassId] = useState(null);

  const [sForm, setSForm] = useState({
    session_date: new Date().toISOString().slice(0, 10), class_id: '', lesson_topic: '', memory_verse: '', attendance_count: '', offering_amount: '', teacher_notes: '',
  });
  const [cForm, setCForm] = useState({
    full_name: '', age: 7, class_id: '', parent_name: '', parent_phone: '', notes: '',
  });
  const [clForm, setClForm] = useState({
    class_name: '', age_range: '', teacher_name: '', teacher_phone: '', room: '', lesson_theme: '',
  });

  const load = () => apiFetch('/api/sunday-school').then((res) => {
    setData(res);
    if (res.classes.length > 0) {
      setSForm((f) => f.class_id ? f : { ...f, class_id: res.classes[0].id });
      setCForm((f) => f.class_id ? f : { ...f, class_id: res.classes[0].id });
    }
  }).catch(console.error);

  useEffect(() => { load(); }, []);

  const saveSession = async (e) => {
    e.preventDefault();
    if (editingSessId) {
      await apiFetch(`/api/sunday-school/sessions/${editingSessId}`, { method: 'PUT', body: JSON.stringify(sForm) });
    } else {
      await apiFetch('/api/sunday-school/sessions', { method: 'POST', body: JSON.stringify(sForm) });
    }
    setEditingSessId(null);
    setSForm({ ...sForm, lesson_topic: '', memory_verse: '', attendance_count: '', offering_amount: '', teacher_notes: '' });
    setShowSessForm(false);
    load();
  };

  const saveChild = async (e) => {
    e.preventDefault();
    if (editingChildId) {
      await apiFetch(`/api/sunday-school/children/${editingChildId}`, { method: 'PUT', body: JSON.stringify(cForm) });
    } else {
      await apiFetch('/api/sunday-school/children', { method: 'POST', body: JSON.stringify(cForm) });
    }
    setEditingChildId(null);
    setCForm({ ...cForm, full_name: '', parent_name: '', parent_phone: '', notes: '' });
    setShowChildForm(false);
    load();
  };

  const saveClass = async (e) => {
    e.preventDefault();
    if (editingClassId) {
      await apiFetch(`/api/sunday-school/classes/${editingClassId}`, { method: 'PUT', body: JSON.stringify(clForm) });
    } else {
      await apiFetch('/api/sunday-school/classes', { method: 'POST', body: JSON.stringify(clForm) });
    }
    setEditingClassId(null);
    setClForm({ class_name: '', age_range: '', teacher_name: '', teacher_phone: '', room: '', lesson_theme: '' });
    setShowClassForm(false);
    load();
  };

  const delItem = async (url, label) => {
    if (!confirm(`Delete this ${label}?`)) return;
    await apiFetch(url, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Sunday School Department</h2>
          <p className="text-xs sm:text-sm text-[#64716d]">Manage children classes, teachers, Sunday lessons, attendance &amp; offerings</p>
        </div>
        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-[#e7e1d5]">
          <button onClick={() => setSubTab('sessions')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${subTab === 'sessions' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}>Lessons &amp; Logs</button>
          <button onClick={() => setSubTab('children')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${subTab === 'children' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}>Children ({data.children.length})</button>
          <button onClick={() => setSubTab('classes')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${subTab === 'classes' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}>Classes ({data.classes.length})</button>
        </div>
      </div>

      {subTab === 'sessions' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => { setEditingSessId(null); setShowSessForm((v) => !v); }} className="px-4 py-2 rounded-xl bg-[#143d34] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> Log Sunday Lesson
            </button>
          </div>

          {showSessForm && (
            <form onSubmit={saveSession} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
              <div className="font-bold text-sm">{editingSessId ? 'Edit Sunday Lesson Log' : 'Record Sunday School Lesson & Attendance'}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input type="date" required value={sForm.session_date} onChange={(e) => setSForm({ ...sForm, session_date: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <select value={sForm.class_id} onChange={(e) => setSForm({ ...sForm, class_id: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  {data.classes.map((c) => <option key={c.id} value={c.id}>{c.class_name}</option>)}
                </select>
                <input required placeholder="Lesson Topic *" value={sForm.lesson_topic} onChange={(e) => setSForm({ ...sForm, lesson_topic: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Memory Verse" value={sForm.memory_verse} onChange={(e) => setSForm({ ...sForm, memory_verse: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="number" placeholder="Children Present" value={sForm.attendance_count} onChange={(e) => setSForm({ ...sForm, attendance_count: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="number" step="0.01" placeholder={`Offering (${currency})`} value={sForm.offering_amount} onChange={(e) => setSForm({ ...sForm, offering_amount: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Teacher Notes" value={sForm.teacher_notes} onChange={(e) => setSForm({ ...sForm, teacher_notes: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm sm:col-span-2 lg:col-span-3" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setShowSessForm(false); setEditingSessId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingSessId ? 'Update Lesson' : 'Save Lesson Log'}</button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {data.sessions.map((s) => (
              <div key={s.id} className="bg-white rounded-2xl p-4 border border-[#e7e1d5] flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#e8f0ec] text-[#143d34] font-semibold">{s.class_name || 'General'}</span>
                    <span className="text-xs text-[#64716d]">{s.session_date}</span>
                  </div>
                  <div className="font-bold text-sm mt-1">{s.lesson_topic}</div>
                  <div className="text-xs text-[#4e5b57] mt-1">
                    {s.memory_verse ? `Verse: ${s.memory_verse} • ` : ''}
                    Attendance: <strong>{s.attendance_count}</strong> • Offering: <strong>{formatMoney(s.offering_amount, currency)}</strong>
                  </div>
                  {s.teacher_notes && <div className="text-xs text-[#64716d] mt-1">{s.teacher_notes}</div>}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => { setEditingSessId(s.id); setSForm({ session_date: s.session_date, class_id: s.class_id || '', lesson_topic: s.lesson_topic, memory_verse: s.memory_verse || '', attendance_count: s.attendance_count, offering_amount: s.offering_amount, teacher_notes: s.teacher_notes || '' }); setShowSessForm(true); }} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => delItem(`/api/sunday-school/sessions/${s.id}`, 'lesson log')} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'children' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => { setEditingChildId(null); setShowChildForm((v) => !v); }} className="px-4 py-2 rounded-xl bg-[#143d34] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> Register Child
            </button>
          </div>

          {showChildForm && (
            <form onSubmit={saveChild} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
              <div className="font-bold text-sm flex items-center gap-2"><Baby className="w-4 h-4 text-[#143d34]" /> {editingChildId ? 'Edit Child Details' : 'Register Sunday School Child'}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input required placeholder="Child Full Name *" value={cForm.full_name} onChange={(e) => setCForm({ ...cForm, full_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input type="number" placeholder="Age" value={cForm.age} onChange={(e) => setCForm({ ...cForm, age: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <select value={cForm.class_id} onChange={(e) => setCForm({ ...cForm, class_id: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                  {data.classes.map((c) => <option key={c.id} value={c.id}>{c.class_name}</option>)}
                </select>
                <input placeholder="Parent / Guardian Name" value={cForm.parent_name} onChange={(e) => setCForm({ ...cForm, parent_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Parent Phone" value={cForm.parent_phone} onChange={(e) => setCForm({ ...cForm, parent_phone: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Allergies / Notes" value={cForm.notes} onChange={(e) => setCForm({ ...cForm, notes: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setShowChildForm(false); setEditingChildId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingChildId ? 'Update Child' : 'Save Child'}</button>
              </div>
            </form>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.children.map((ch) => (
              <div key={ch.id} className="bg-white rounded-2xl p-4 border border-[#e7e1d5] flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-sm">{ch.full_name} <span className="text-xs font-normal text-[#64716d]">({ch.age} yrs)</span></div>
                  <div className="text-xs font-semibold text-[#143d34] mt-0.5">{ch.class_name || 'Unassigned'}</div>
                  <div className="text-xs text-[#64716d] mt-1">Parent: {ch.parent_name} {ch.parent_phone ? `• ${ch.parent_phone}` : ''}</div>
                  {ch.notes && <div className="text-xs text-[#4e5b57] mt-1">{ch.notes}</div>}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => { setEditingChildId(ch.id); setCForm({ full_name: ch.full_name, age: ch.age, class_id: ch.class_id || '', parent_name: ch.parent_name || '', parent_phone: ch.parent_phone || '', notes: ch.notes || '' }); setShowChildForm(true); }} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => delItem(`/api/sunday-school/children/${ch.id}`, 'child record')} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'classes' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => { setEditingClassId(null); setShowClassForm((v) => !v); }} className="px-4 py-2 rounded-xl bg-[#143d34] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> Add Class
            </button>
          </div>

          {showClassForm && (
            <form onSubmit={saveClass} className="bg-white rounded-2xl p-5 border border-[#c9973b]/50 space-y-3">
              <div className="font-bold text-sm flex items-center gap-2"><BookOpen className="w-4 h-4 text-[#143d34]" /> {editingClassId ? 'Edit Sunday School Class' : 'Add Sunday School Class'}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input required placeholder="Class Name *" value={clForm.class_name} onChange={(e) => setClForm({ ...clForm, class_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Age Range" value={clForm.age_range} onChange={(e) => setClForm({ ...clForm, age_range: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Teacher Name" value={clForm.teacher_name} onChange={(e) => setClForm({ ...clForm, teacher_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Teacher Phone" value={clForm.teacher_phone} onChange={(e) => setClForm({ ...clForm, teacher_phone: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Room" value={clForm.room} onChange={(e) => setClForm({ ...clForm, room: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
                <input placeholder="Current Term Theme" value={clForm.lesson_theme} onChange={(e) => setClForm({ ...clForm, lesson_theme: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setShowClassForm(false); setEditingClassId(null); }} className="px-4 py-2 rounded-xl border border-[#dcd4c6] text-xs font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold cursor-pointer">{editingClassId ? 'Update Class' : 'Save Class'}</button>
              </div>
            </form>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.classes.map((cls) => (
              <div key={cls.id} className="bg-white rounded-2xl p-4 border border-[#e7e1d5] flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-sm">{cls.class_name} <span className="text-xs font-normal text-[#64716d]">({cls.age_range})</span></div>
                  <div className="text-xs text-[#64716d] mt-1">{cls.teacher_name} • {cls.room}</div>
                  <div className="text-xs text-[#143d34] mt-1 flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {cls.student_count} registered children</div>
                  {cls.lesson_theme && <div className="text-xs text-[#4e5b57] mt-1 italic">Theme: {cls.lesson_theme}</div>}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => { setEditingClassId(cls.id); setClForm({ class_name: cls.class_name, age_range: cls.age_range || '', teacher_name: cls.teacher_name || '', teacher_phone: cls.teacher_phone || '', room: cls.room || '', lesson_theme: cls.lesson_theme || '' }); setShowClassForm(true); }} className="p-1.5 text-[#143d34] hover:bg-[#e8f0ec] rounded-lg cursor-pointer" title="Edit"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => delItem(`/api/sunday-school/classes/${cls.id}`, 'class')} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
