import React, { useEffect, useState } from 'react';
import {
  Wallet, TrendingUp, Hammer, Users, Baby, Calendar,
  FileText, ArrowUpRight, ArrowDownRight, Sparkles,
  Smartphone, Building2, MessageSquare
} from 'lucide-react';
import { apiFetch, formatMoney } from '../../api.js';

export default function DashboardView({ currency, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/dashboard')
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-center text-sm text-[#64716d]">Loading church overview...</div>;
  }
  if (!data) return null;

  const { kpis, latestAttendance, recentTransactions, upcomingPrograms, recentMeetings, recentMobilePayments, offeringBreakdown } = data;
  const maxOfferingCat = Math.max(1, ...offeringBreakdown.map((b) => b.total || 0));

  const cards = [
    { label: 'Net Church Balance', value: formatMoney(kpis.netBalance, currency), sub: `Income ${formatMoney(kpis.totalIncome, currency)}`, icon: Wallet, color: 'bg-[#143d34] text-white', tab: 'transactions' },
    { label: 'Pending Phone Payments', value: `${kpis.pendingPaymentsCount || 0} (${formatMoney(kpis.pendingPaymentsTotal, currency)})`, sub: 'Tap to verify member pledges', icon: Smartphone, color: kpis.pendingPaymentsCount > 0 ? 'bg-amber-50 border-2 border-amber-400 text-amber-950' : 'bg-white text-[#1d2422] border border-[#e7e1d5]', tab: 'pledges' },
    { label: 'Offerings & Tithes', value: formatMoney((kpis.totalOfferings || 0) + (kpis.totalTithes || 0), currency), sub: `Tithes: ${formatMoney(kpis.totalTithes, currency)}`, icon: Sparkles, color: 'bg-white text-[#1d2422] border border-[#e7e1d5]', tab: 'offerings' },
    { label: 'Project Money Raised', value: formatMoney(kpis.totalProjectRaised, currency), sub: 'Building & church projects', icon: Hammer, color: 'bg-white text-[#1d2422] border border-[#e7e1d5]', tab: 'projects' },
    { label: 'Youth Contributions', value: formatMoney(kpis.totalYouthContrib, currency), sub: 'Dues, camp & projects', icon: TrendingUp, color: 'bg-white text-[#1d2422] border border-[#e7e1d5]', tab: 'youth' },
    { label: 'Branches / Members / Kids', value: `${kpis.branchesCount} / ${kpis.memberCount} / ${kpis.childCount}`, sub: latestAttendance ? `Last service: ${latestAttendance.total_count}` : 'BFCM Directory', icon: Building2, color: 'bg-white text-[#1d2422] border border-[#e7e1d5]', tab: 'branches' },
  ];

  return (
    <div className="space-y-6">
      {(kpis.pendingPaymentsCount > 0 || kpis.newRecommendationsCount > 0) && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm font-semibold text-amber-950 flex flex-wrap items-center gap-4">
            {kpis.pendingPaymentsCount > 0 && (
              <button onClick={() => onNavigate('pledges')} className="inline-flex items-center gap-1.5 underline cursor-pointer">
                <Smartphone className="w-4 h-4 text-amber-700" />
                {kpis.pendingPaymentsCount} mobile pledge payment(s) awaiting verification
              </button>
            )}
            {kpis.newRecommendationsCount > 0 && (
              <button onClick={() => onNavigate('recommendations')} className="inline-flex items-center gap-1.5 underline cursor-pointer">
                <MessageSquare className="w-4 h-4 text-amber-700" />
                {kpis.newRecommendationsCount} new participant recommendation(s)
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              onClick={() => onNavigate(c.tab)}
              className={`text-left rounded-2xl p-5 shadow-sm transition hover:shadow-md cursor-pointer ${c.color}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider opacity-80">{c.label}</span>
                <Icon className="w-5 h-5 opacity-80" />
              </div>
              <div className="text-xl sm:text-2xl font-bold tracking-tight">{c.value}</div>
              <div className="text-xs opacity-75 mt-1">{c.sub}</div>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Mobile Payments */}
        <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-base flex items-center gap-2"><Smartphone className="w-4 h-4 text-[#143d34]" /> Recent Phone Pledge Payments</h3>
            <button onClick={() => onNavigate('pledges')} className="text-xs font-semibold text-[#143d34] hover:underline cursor-pointer">
              Manage &amp; Verify →
            </button>
          </div>
          <div className="space-y-2.5">
            {(recentMobilePayments || []).length === 0 && <p className="text-sm text-[#64716d]">No phone payments yet.</p>}
            {(recentMobilePayments || []).map((pm) => (
              <div key={pm.id} className="p-3 rounded-xl bg-[#faf8f4] border border-[#ece6da] flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{pm.payer_name} <span className="text-xs font-normal text-[#64716d]">({pm.payer_phone})</span></div>
                  <div className="text-xs text-[#64716d]">{pm.purpose} • {pm.reference_no || pm.payment_method}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-[#143d34]">{formatMoney(pm.amount, currency)}</div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${pm.status === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-200 text-amber-900'}`}>
                    {pm.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Offering Breakdown */}
        <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-base">Offerings &amp; Tithes Breakdown</h3>
            <button onClick={() => onNavigate('offerings')} className="text-xs font-semibold text-[#143d34] hover:underline cursor-pointer">
              View details →
            </button>
          </div>
          <div className="space-y-3">
            {offeringBreakdown.map((b) => (
              <div key={b.category}>
                <div className="flex items-center justify-between text-xs sm:text-sm mb-1">
                  <span className="font-medium">{b.category} <span className="text-[#64716d]">({b.entries})</span></span>
                  <span className="font-semibold">{formatMoney(b.total, currency)}</span>
                </div>
                <div className="h-2 rounded-full bg-[#f0ebe0] overflow-hidden">
                  <div className="h-full bg-[#143d34] rounded-full" style={{ width: `${Math.round((b.total / maxOfferingCat) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-base">Recent Transactions</h3>
            <button onClick={() => onNavigate('transactions')} className="text-xs font-semibold text-[#143d34] hover:underline cursor-pointer">
              Full ledger →
            </button>
          </div>
          <div className="space-y-2.5">
            {recentTransactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between gap-3 py-2 border-b border-[#f5f1e8] last:border-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tx.tx_type === 'Income' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {tx.tx_type === 'Income' ? <ArrowDownRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{tx.description}</div>
                    <div className="text-xs text-[#64716d] truncate">{tx.date} • {tx.category}</div>
                  </div>
                </div>
                <div className={`text-sm font-bold shrink-0 ${tx.tx_type === 'Income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {tx.tx_type === 'Income' ? '+' : '-'}{formatMoney(tx.amount, currency)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Programs & Meetings */}
        <div className="bg-white rounded-2xl p-5 border border-[#e7e1d5] shadow-sm space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-base flex items-center gap-2"><Calendar className="w-4 h-4 text-[#143d34]" /> Upcoming &amp; Erupting Programs</h3>
              <button onClick={() => onNavigate('program')} className="text-xs font-semibold text-[#143d34] hover:underline cursor-pointer">Manage →</button>
            </div>
            <div className="space-y-2">
              {upcomingPrograms.map((p) => (
                <div key={p.id} className="p-2.5 rounded-xl bg-[#faf8f4] border border-[#ece6da] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">{p.is_urgent ? '⚡ ' : ''}{p.title}</div>
                    <div className="text-xs text-[#64716d]">{p.start_date} • {p.branch_name || p.department}</div>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium shrink-0">{p.status}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#f0ebe0]">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-sm flex items-center gap-2"><FileText className="w-4 h-4 text-[#143d34]" /> Recent Meetings</h3>
              <button onClick={() => onNavigate('meetings')} className="text-xs font-semibold text-[#143d34] hover:underline cursor-pointer">All minutes →</button>
            </div>
            {recentMeetings.slice(0, 2).map((m) => (
              <div key={m.id} className="text-xs py-1.5">
                <strong>{m.title}</strong> ({m.meeting_date}) — <span className="text-[#4e5b57]">{m.resolutions}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
