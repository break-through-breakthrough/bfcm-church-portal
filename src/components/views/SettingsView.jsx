import React, { useEffect, useState } from 'react';
import {
  Save, Plus, Trash2, Users, Smartphone, ShieldAlert,
  History, Globe, UserPlus
} from 'lucide-react';
import { apiFetch } from '../../api.js';

const ROLES = ['Super Admin', 'Pastor', 'Treasurer', 'Secretary', 'Youth Leader', 'Sunday School Lead', 'Branch Pastor'];

export default function SettingsView({ currentUser, onSaved }) {
  const [form, setForm] = useState(null);
  const [newPin, setNewPin] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [users, setUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [showUserForm, setShowUserForm] = useState(false);
  const [userForm, setUserForm] = useState({
    username: '', full_name: '', role: 'Treasurer', branch_name: 'All Branches', password: '',
  });
  const [userErr, setUserErr] = useState('');
  const [clearStatus, setClearStatus] = useState('');
  const [alsoClearBranches, setAlsoClearBranches] = useState(false);

  const loadExtras = () => {
    apiFetch('/api/users').then(setUsers).catch(() => {});
    apiFetch('/api/branches').then(setBranches).catch(() => {});
    apiFetch('/api/audit-logs').then(setAuditLogs).catch(() => {});
  };

  useEffect(() => {
    apiFetch('/api/settings').then(setForm).catch(console.error);
    loadExtras();
  }, []);

  if (!form) return <div className="p-8 text-center text-sm text-[#64716d]">Loading settings...</div>;

  const isSuperAdmin = currentUser?.role === 'Super Admin';

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = { ...form };
    if (newPin.trim().length >= 4) payload.newPin = newPin.trim();
    const updated = await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(payload) });
    setForm(updated);
    setNewPin('');
    setSavedMsg('Church settings & M-Pesa configuration saved!');
    onSaved?.();
    loadExtras();
    setTimeout(() => setSavedMsg(''), 3500);
  };

  const addAnnouncement = () => {
    const list = [...(form.announcements || []), { id: Date.now(), title: 'New Announcement', date: 'This Sunday', text: '' }];
    setForm({ ...form, announcements: list });
  };

  const updateAnnouncement = (idx, key, val) => {
    const list = [...(form.announcements || [])];
    list[idx] = { ...list[idx], [key]: val };
    setForm({ ...form, announcements: list });
  };

  const removeAnnouncement = (idx) => {
    setForm({ ...form, announcements: (form.announcements || []).filter((_, i) => i !== idx) });
  };

  const createLeader = async (e) => {
    e.preventDefault();
    setUserErr('');
    try {
      await apiFetch('/api/users', { method: 'POST', body: JSON.stringify(userForm) });
      setUserForm({ username: '', full_name: '', role: 'Treasurer', branch_name: 'All Branches', password: '' });
      setShowUserForm(false);
      loadExtras();
    } catch (err) {
      setUserErr(err.message);
    }
  };

  const toggleUserActive = async (u) => {
    await apiFetch(`/api/users/${u.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...u, is_active: !u.is_active }),
    });
    loadExtras();
  };

  const deleteLeader = async (u) => {
    if (!confirm(`Delete leader account "${u.username}"?`)) return;
    await apiFetch(`/api/users/${u.id}`, { method: 'DELETE' });
    loadExtras();
  };

  const handleClearDemo = async () => {
    if (!confirm('Are you sure? This will permanently delete all sample/demo records (offerings, projects, transactions, members, programs, meetings, pledges) while keeping your church settings and leader logins.')) return;
    await apiFetch('/api/admin/clear-demo', {
      method: 'POST',
      body: JSON.stringify({ clearBranches: alsoClearBranches }),
    });
    setClearStatus('Demo data cleared! You now have a clean slate for real BFCM records.');
    onSaved?.();
    loadExtras();
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Church Website, M-Pesa &amp; System Settings</h2>
            <p className="text-xs sm:text-sm text-[#64716d]">Manage church profile, currency, Daraja M-Pesa STK Push, announcements &amp; PIN</p>
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#143d34] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer">
            <Save className="w-4 h-4" /> Save All Settings
          </button>
        </div>

        {savedMsg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">{savedMsg}</div>}

        <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5] grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold space-y-1">
            <span>Church Name</span>
            <input value={form.churchName || ''} onChange={(e) => setForm({ ...form, churchName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>Pastor / Leadership Name</span>
            <input value={form.pastorName || ''} onChange={(e) => setForm({ ...form, pastorName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1 sm:col-span-2">
            <span>Tagline / Welcome Verse</span>
            <input value={form.tagline || ''} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1 sm:col-span-2">
            <span>Yearly Theme</span>
            <input value={form.yearlyTheme || ''} onChange={(e) => setForm({ ...form, yearlyTheme: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>Currency Code (KES, USD, NGN, UGX, GBP...)</span>
            <input value={form.currency || 'KES'} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>Quick Manager PIN (min 4 chars, leave blank to keep)</span>
            <input type="password" placeholder="New Quick PIN" value={newPin} onChange={(e) => setNewPin(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>Church Phone</span>
            <input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>Church Email</span>
            <input value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>M-Pesa Phone Number (Send Money / Pochi)</span>
            <input placeholder="e.g. 0712 345 678 (Name)" value={form.mpesaPhoneNumber || ''} onChange={(e) => setForm({ ...form, mpesaPhoneNumber: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>M-Pesa Till Number (Buy Goods)</span>
            <input placeholder="e.g. 543210" value={form.mpesaTillNumber || ''} onChange={(e) => setForm({ ...form, mpesaTillNumber: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>M-Pesa Business Number (Paybill)</span>
            <input placeholder="e.g. 247247" value={form.mpesaBusinessNumber || ''} onChange={(e) => setForm({ ...form, mpesaBusinessNumber: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1">
            <span>Paybill Account Name / Number</span>
            <input placeholder="e.g. BFCM / PLEDGE" value={form.mpesaAccountNumber || ''} onChange={(e) => setForm({ ...form, mpesaAccountNumber: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1 sm:col-span-2">
            <span>Extra Giving Instructions (Optional)</span>
            <input placeholder="e.g. Include your name or branch in the message" value={form.paybillInfo || ''} onChange={(e) => setForm({ ...form, paybillInfo: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
          <label className="text-xs font-semibold space-y-1 sm:col-span-2">
            <span>Church Location / Address</span>
            <input value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
          </label>
        </div>

        {/* M-Pesa Daraja STK Push Settings */}
        <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5] space-y-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-emerald-700" />
            <div>
              <h3 className="font-bold text-base">M-Pesa STK Push (Safaricom Daraja API)</h3>
              <p className="text-xs text-[#64716d]">Enable direct phone STK prompts &amp; automatic payment verification when deployed on HTTPS</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold space-y-1">
              <span>Environment</span>
              <select value={form.mpesaEnv || 'sandbox'} onChange={(e) => setForm({ ...form, mpesaEnv: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                <option value="sandbox">Sandbox (Testing)</option>
                <option value="live">Live (Production)</option>
              </select>
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Business Shortcode / Paybill</span>
              <input placeholder="e.g. 174379 (sandbox) or your Paybill" value={form.mpesaShortcode || ''} onChange={(e) => setForm({ ...form, mpesaShortcode: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Daraja Consumer Key</span>
              <input value={form.mpesaConsumerKey || ''} onChange={(e) => setForm({ ...form, mpesaConsumerKey: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Daraja Consumer Secret</span>
              <input type="password" value={form.mpesaConsumerSecret || ''} onChange={(e) => setForm({ ...form, mpesaConsumerSecret: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Lipa Na M-Pesa Passkey</span>
              <input type="password" value={form.mpesaPasskey || ''} onChange={(e) => setForm({ ...form, mpesaPasskey: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            </label>
            <label className="text-xs font-semibold space-y-1">
              <span>Public HTTPS Base URL (for Callback)</span>
              <input placeholder="e.g. https://bfcm-church.onrender.com" value={form.mpesaCallbackUrl || ''} onChange={(e) => setForm({ ...form, mpesaCallbackUrl: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            </label>
          </div>
        </div>

        {/* Public Announcements Editor */}
        <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm">Public Website Announcements</h3>
            <button type="button" onClick={addAnnouncement} className="px-3 py-1.5 rounded-lg bg-[#e8f0ec] text-[#143d34] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          {(form.announcements || []).map((a, idx) => (
            <div key={a.id || idx} className="p-3 rounded-xl bg-[#faf8f4] border border-[#ece6da] grid gap-2 sm:grid-cols-3 items-start">
              <input placeholder="Title" value={a.title} onChange={(e) => updateAnnouncement(idx, 'title', e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[#dcd4c6] bg-white text-xs sm:text-sm" />
              <input placeholder="Date / Time" value={a.date} onChange={(e) => updateAnnouncement(idx, 'date', e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[#dcd4c6] bg-white text-xs sm:text-sm" />
              <div className="flex gap-2">
                <input placeholder="Details" value={a.text} onChange={(e) => updateAnnouncement(idx, 'text', e.target.value)} className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#dcd4c6] bg-white text-xs sm:text-sm" />
                <button type="button" onClick={() => removeAnnouncement(idx)} className="p-1.5 text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
        </div>
      </form>

      {/* Individual Leader Logins */}
      <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#143d34]" />
            <div>
              <h3 className="font-bold text-base">Individual Leader Logins</h3>
              <p className="text-xs text-[#64716d]">Create personal accounts for Pastors, Treasurers, Secretaries, Youth &amp; Branch Leaders</p>
            </div>
          </div>
          {isSuperAdmin && (
            <button onClick={() => setShowUserForm((v) => !v)} className="px-3.5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <UserPlus className="w-4 h-4" /> Add Leader Account
            </button>
          )}
        </div>

        {showUserForm && isSuperAdmin && (
          <form onSubmit={createLeader} className="p-4 rounded-xl bg-[#faf8f4] border border-[#c9973b]/50 space-y-3">
            {userErr && <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs">{userErr}</div>}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <input required placeholder="Username (e.g. pastor.east)" value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-white text-sm" />
              <input required placeholder="Full Name" value={userForm.full_name} onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-white text-sm" />
              <select value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-white text-sm">
                {ROLES.map((r) => <option key={r}>{r}</option>)}
              </select>
              <select value={userForm.branch_name} onChange={(e) => setUserForm({ ...userForm, branch_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-white text-sm">
                <option value="All Branches">All Branches</option>
                {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
              </select>
              <input required type="password" placeholder="Password (min 4 chars)" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} className="px-3 py-2 rounded-xl border border-[#dcd4c6] bg-white text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowUserForm(false)} className="px-3 py-1.5 rounded-lg border border-[#dcd4c6] text-xs cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#143d34] text-white text-xs font-semibold cursor-pointer">Create Leader</button>
            </div>
          </form>
        )}

        <div className="divide-y divide-[#f0ebe0]">
          {users.map((u) => (
            <div key={u.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm">{u.full_name} <span className="text-xs font-normal text-[#64716d]">(@{u.username})</span></div>
                <div className="text-xs text-[#64716d]">{u.role} • {u.branch_name}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                  {u.is_active ? 'Active' : 'Disabled'}
                </span>
                {isSuperAdmin && u.username !== 'admin' && (
                  <>
                    <button onClick={() => toggleUserActive(u)} className="px-2.5 py-1 rounded-lg border border-[#dcd4c6] text-xs font-semibold cursor-pointer">
                      {u.is_active ? 'Disable' : 'Enable'}
                    </button>
                    <button onClick={() => deleteLeader(u)} className="p-1 text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Log */}
      <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5] space-y-3">
        <div className="flex items-center gap-2 font-bold text-base">
          <History className="w-5 h-5 text-[#143d34]" /> Recent Leader Activity Log
        </div>
        <div className="max-h-56 overflow-y-auto divide-y divide-[#f0ebe0] text-xs">
          {auditLogs.length === 0 && <div className="text-[#64716d] py-2">No activity logged yet.</div>}
          {auditLogs.map((log) => (
            <div key={log.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong className="text-[#143d34]">{log.actor_name}</strong> ({log.actor_role}) — {log.action}
                {log.details ? <span className="text-[#64716d]"> • {log.details}</span> : null}
              </div>
              <span className="text-[#64716d]">{log.created_at}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Online Hosting Guide & Clear Demo Data */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="bg-[#f5f8f6] rounded-2xl p-5 border border-[#d6e5df] space-y-2">
          <div className="flex items-center gap-2 font-bold text-base text-[#143d34]">
            <Globe className="w-5 h-5" /> Online Hosting &amp; Cloud Deployment
          </div>
          <p className="text-xs text-[#4e5b57] leading-relaxed">
            Your project includes <strong>Dockerfile</strong>, <strong>render.yaml</strong>, and <strong>DEPLOY.md</strong> for deploying online with HTTPS (required for phone PWA installation and Safaricom M-Pesa STK Push callbacks). Set environment variable <code>DATA_DIR=/data</code> on your host persistent disk so <code>church.db</code> is preserved across updates.
          </p>
        </div>

        {isSuperAdmin && (
          <div className="bg-rose-50/70 rounded-2xl p-5 border border-rose-200 space-y-3">
            <div className="flex items-center gap-2 font-bold text-base text-rose-900">
              <ShieldAlert className="w-5 h-5" /> Clear Demo / Sample Data
            </div>
            <p className="text-xs text-rose-800">
              Ready to go live? Clear all sample offerings, projects, members, pledges, programs, and meetings while keeping your church settings and leader accounts.
            </p>
            <label className="flex items-center gap-2 text-xs font-medium text-rose-900">
              <input type="checkbox" checked={alsoClearBranches} onChange={(e) => setAlsoClearBranches(e.target.checked)} />
              Also delete sample branches
            </label>
            {clearStatus && <div className="p-2.5 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-semibold">{clearStatus}</div>}
            <button
              type="button"
              onClick={handleClearDemo}
              className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
            >
              Clear All Demo Records Now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
