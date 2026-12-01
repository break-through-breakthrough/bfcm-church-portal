import React, { useState } from 'react';
import {
  LayoutDashboard, Coins, Hammer, ArrowLeftRight, Users,
  Sparkles, Baby, Calendar, FileText, Settings, Globe,
  LogOut, Lock, Menu, X, Building2, CreditCard, MessageSquare
} from 'lucide-react';
import { apiFetch, setToken } from '../api.js';
import DashboardView from './views/DashboardView.jsx';
import BranchesView from './views/BranchesView.jsx';
import PledgesView from './views/PledgesView.jsx';
import RecommendationsView from './views/RecommendationsView.jsx';
import OfferingsView from './views/OfferingsView.jsx';
import ProjectsView from './views/ProjectsView.jsx';
import TransactionsView from './views/TransactionsView.jsx';
import RegisterView from './views/RegisterView.jsx';
import YouthView from './views/YouthView.jsx';
import SundaySchoolView from './views/SundaySchoolView.jsx';
import ProgramView from './views/ProgramView.jsx';
import MeetingsView from './views/MeetingsView.jsx';
import SettingsView from './views/SettingsView.jsx';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'pledges', label: 'Pledges & Pay', icon: CreditCard },
  { id: 'branches', label: 'Branches', icon: Building2 },
  { id: 'offerings', label: 'Offerings & Tithes', icon: Coins },
  { id: 'projects', label: 'Project Money', icon: Hammer },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'register', label: 'Register', icon: Users },
  { id: 'youth', label: 'Youth Dept', icon: Sparkles },
  { id: 'sundayschool', label: 'Sunday School', icon: Baby },
  { id: 'program', label: 'Programs', icon: Calendar },
  { id: 'meetings', label: 'Meetings', icon: FileText },
  { id: 'recommendations', label: 'Recommendations', icon: MessageSquare },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function AdminPortal({
  authenticated,
  currentUser,
  onAuthChange,
  churchName,
  currency,
  onBackToSite,
  onRefreshPublic,
}) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loginMode, setLoginMode] = useState('account'); // 'account' | 'pin'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [authError, setAuthError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      const body = loginMode === 'account' ? { username, password } : { pin };
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setToken(res.token);
      setPin('');
      setPassword('');
      onAuthChange(true, res.user);
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setToken('');
    onAuthChange(false, null);
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#faf8f4] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 border border-[#e7e1d5] shadow-lg space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#143d34] text-[#c9973b] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold leading-tight">{churchName}</h2>
              <p className="text-xs text-[#64716d]">Authorized Leaders &amp; Managers Portal</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-[#faf8f4] p-1 rounded-xl border border-[#e7e1d5]">
            <button
              type="button"
              onClick={() => { setLoginMode('account'); setAuthError(''); }}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${loginMode === 'account' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}
            >
              Leader Account
            </button>
            <button
              type="button"
              onClick={() => { setLoginMode('pin'); setAuthError(''); }}
              className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${loginMode === 'pin' ? 'bg-[#143d34] text-white' : 'text-[#4e5b57]'}`}
            >
              Quick PIN
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {loginMode === 'account' ? (
              <>
                <label className="block text-xs font-semibold space-y-1">
                  <span>Leader Username</span>
                  <input
                    autoFocus
                    required
                    placeholder="e.g. admin or treasurer"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm"
                  />
                </label>
                <label className="block text-xs font-semibold space-y-1">
                  <span>Password</span>
                  <input
                    type="password"
                    required
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm"
                  />
                </label>
              </>
            ) : (
              <label className="block text-xs font-semibold space-y-1.5">
                <span>Enter Authorized Manager PIN</span>
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  required
                  placeholder="Default PIN: 1234"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-base tracking-widest"
                />
              </label>
            )}

            {authError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">{authError}</div>
            )}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#143d34] hover:bg-[#0f2f28] text-white font-semibold text-sm transition cursor-pointer"
            >
              Sign In to Manager Portal
            </button>
          </form>

          <div className="pt-3 border-t border-[#f0ebe0] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64716d]">
            <span>{loginMode === 'account' ? 'Default: admin / admin123' : 'Default PIN: 1234'}</span>
            <button onClick={onBackToSite} className="font-semibold text-[#143d34] hover:underline cursor-pointer">
              ← Back to Participant Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf8f4] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:sticky md:top-0 md:h-screen md:flex-col bg-[#143d34] text-[#faf8f4] p-4 z-30 no-print">
        <div className="flex items-center gap-2.5 px-2 py-2 mb-3 border-b border-white/10">
          <div className="w-9 h-9 rounded-xl bg-[#c9973b] text-[#143d34] flex items-center justify-center font-bold shrink-0">✝</div>
          <div className="min-w-0">
            <div className="font-bold text-xs truncate">{churchName}</div>
            <div className="text-[11px] text-[#f3d18d] truncate">{currentUser?.full_name || 'Authorized Manager'}</div>
            <div className="text-[10px] text-[#d6e5df] truncate">{currentUser?.role || 'Manager'}</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                  active ? 'bg-[#c9973b] text-[#143d34] font-bold' : 'text-[#e6efe9] hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-3 mt-3 border-t border-white/10 space-y-1.5">
          <button
            onClick={onBackToSite}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <Globe className="w-4 h-4" /> Participant Website
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-200 hover:bg-rose-500/20 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Header & Scrollable Tab Bar */}
      <header className="md:hidden sticky top-0 z-40 bg-[#143d34] text-white no-print">
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <button onClick={() => setMobileMenuOpen((v) => !v)} className="p-1.5 rounded-lg bg-white/10">
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="min-w-0">
              <div className="font-bold text-xs truncate">BFCM Manager Portal</div>
              <div className="text-[10px] text-[#f3d18d] truncate">{currentUser?.full_name} ({currentUser?.role})</div>
            </div>
          </div>
          <button
            onClick={onBackToSite}
            className="px-3 py-1.5 rounded-lg bg-[#c9973b] text-[#143d34] text-xs font-bold inline-flex items-center gap-1 shrink-0"
          >
            <Globe className="w-3.5 h-3.5" /> Participant Site
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-3 pb-2.5 overflow-x-auto no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition ${
                  active ? 'bg-[#c9973b] text-[#143d34]' : 'bg-white/10 text-[#e6efe9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {mobileMenuOpen && (
          <div className="bg-[#0f2f28] border-t border-white/10 px-4 py-3 space-y-1 max-h-80 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false); }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm ${
                    activeTab === item.id ? 'bg-[#c9973b] text-[#143d34] font-bold' : 'text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button onClick={handleLogout} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-rose-300">
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && <DashboardView currency={currency} onNavigate={setActiveTab} />}
          {activeTab === 'pledges' && <PledgesView currency={currency} />}
          {activeTab === 'branches' && <BranchesView />}
          {activeTab === 'offerings' && <OfferingsView currency={currency} />}
          {activeTab === 'projects' && <ProjectsView currency={currency} />}
          {activeTab === 'transactions' && <TransactionsView currency={currency} />}
          {activeTab === 'register' && <RegisterView />}
          {activeTab === 'youth' && <YouthView currency={currency} />}
          {activeTab === 'sundayschool' && <SundaySchoolView currency={currency} />}
          {activeTab === 'program' && <ProgramView />}
          {activeTab === 'meetings' && <MeetingsView />}
          {activeTab === 'recommendations' && <RecommendationsView />}
          {activeTab === 'settings' && <SettingsView currentUser={currentUser} onSaved={onRefreshPublic} />}
        </div>
      </main>
    </div>
  );
}
