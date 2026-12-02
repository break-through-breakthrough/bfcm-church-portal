import React, { useState } from 'react';
import {
  Calendar, Clock, MapPin, Phone, Mail, HeartHandshake,
  Users, BookOpen, Sparkles, Megaphone, Hammer,
  Smartphone, Home, Building2, Flame, MessageSquarePlus,
  CheckCircle2, CreditCard, MoreHorizontal
} from 'lucide-react';
import { apiFetch, formatMoney, MONTHS } from '../api.js';

export default function PublicSite({ publicData, onOpenAdmin, onRefreshPublic }) {
  const [activeSection, setActiveSection] = useState('home');
  const [deptFilter, setDeptFilter] = useState('All');

  // Participant phone login / pledge state
  const [phoneInput, setPhoneInput] = useState('');
  const [participantData, setParticipantData] = useState(null);
  const [lookupError, setLookupError] = useState('');
  const [paySuccess, setPaySuccess] = useState('');
  const [payError, setPayError] = useState('');
  const [stkBusy, setStkBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [payMode, setPayMode] = useState('pay'); // 'pay' | 'pledge'
  const [payForm, setPayForm] = useState({
    pledge_id: '',
    payer_name: '',
    payer_phone: '',
    branch_name: 'BFCM Headquarters Sanctuary',
    purpose: 'Pledge Payment',
    project_id: '',
    amount: '',
    payment_method: 'M-Pesa Phone Number (Send Money)',
    reference_no: '',
    notes: '',
  });
  const [pledgeForm, setPledgeForm] = useState({
    member_name: '',
    phone: '',
    branch_name: 'BFCM Headquarters Sanctuary',
    purpose: 'Sanctuary Building & Project Pledge',
    project_id: '',
    pledged_amount: '',
    due_date: '',
    notes: '',
  });

  // Recommendations state
  const [recForm, setRecForm] = useState({
    sender_name: '',
    sender_phone: '',
    branch_name: 'BFCM Headquarters Sanctuary',
    category: 'Program Suggestion',
    message: '',
  });
  const [recSuccess, setRecSuccess] = useState('');

  const settings = publicData?.settings || {};
  const mpesaConfigured = Boolean(publicData?.mpesaConfigured);
  const currency = settings.currency || 'KES';
  const branches = publicData?.branches || [];
  const selectedBranchName = payMode === 'pay' ? payForm.branch_name : pledgeForm.branch_name;
  const activeBranch = branches.find((b) => b.branch_name === selectedBranchName) || branches[0] || null;
  const branchHasOwnMpesa = Boolean(activeBranch?.mpesa_phone || activeBranch?.mpesa_till || activeBranch?.mpesa_business_no);
  const shownMpesaPhone = branchHasOwnMpesa ? activeBranch.mpesa_phone : settings.mpesaPhoneNumber;
  const shownMpesaTill = branchHasOwnMpesa ? activeBranch.mpesa_till : settings.mpesaTillNumber;
  const shownMpesaBiz = branchHasOwnMpesa ? activeBranch.mpesa_business_no : settings.mpesaBusinessNumber;
  const shownMpesaAcc = branchHasOwnMpesa ? activeBranch.mpesa_account_no : settings.mpesaAccountNumber;

  const handleSelectGivingBranch = (branchName) => {
    setPayForm((f) => ({ ...f, branch_name: branchName }));
    setPledgeForm((f) => ({ ...f, branch_name: branchName }));
  };
  const serviceTimes = settings.serviceTimes || [];
  const announcements = settings.announcements || [];
  const projects = publicData?.projects || [];
  const programs = publicData?.programs || [];
  const urgentPrograms = programs.filter((p) => p.is_urgent === 1);
  const youthActivities = publicData?.youthActivities || [];
  const sundaySchoolClasses = publicData?.sundaySchoolClasses || [];
  const publicRecommendations = publicData?.publicRecommendations || [];

  const filteredPrograms = deptFilter === 'All'
    ? programs
    : programs.filter((p) => p.department === deptFilter);

  const scrollTo = (id) => {
    setActiveSection(id);
    const el = document.getElementById(`sec-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePhoneLookup = async (e) => {
    e?.preventDefault();
    setLookupError('');
    try {
      const res = await apiFetch('/api/participant/lookup', {
        method: 'POST',
        body: JSON.stringify({ phone: phoneInput }),
      });
      setParticipantData(res);
      setPayForm((f) => ({
        ...f,
        payer_phone: phoneInput,
        payer_name: res.member?.full_name || f.payer_name,
        branch_name: res.member?.branch_name || f.branch_name || (branches[0]?.branch_name || 'BFCM Headquarters Sanctuary'),
      }));
      setPledgeForm((f) => ({
        ...f,
        phone: phoneInput,
        member_name: res.member?.full_name || f.member_name,
        branch_name: res.member?.branch_name || f.branch_name,
      }));
    } catch (err) {
      setLookupError(err.message);
    }
  };

  const selectPledgeToPay = (pledge) => {
    setPayMode('pay');
    setPayForm({
      ...payForm,
      pledge_id: pledge.id,
      payer_name: pledge.member_name,
      payer_phone: pledge.phone,
      branch_name: pledge.branch_name,
      purpose: pledge.purpose,
      project_id: pledge.project_id || '',
      amount: Math.max(0, Number(pledge.pledged_amount) - Number(pledge.paid_amount)) || '',
    });
    scrollTo('pledge');
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    setPaySuccess('');
    setPayError('');
    try {
      await apiFetch('/api/participant/pay', {
        method: 'POST',
        body: JSON.stringify(payForm),
      });
      setPaySuccess('Your payment has been sent! Church leaders & host can now see and verify it.');
      setPayForm((f) => ({ ...f, amount: '', reference_no: '', notes: '', pledge_id: '' }));
      if (phoneInput.trim().length >= 4) handlePhoneLookup();
    } catch (err) {
      setPayError(err.message);
    }
  };

  const triggerMpesaStk = async () => {
    setPaySuccess('');
    setPayError('');
    if (!payForm.payer_name?.trim() || !payForm.payer_phone?.trim() || !Number(payForm.amount)) {
      setPayError('Please enter your Name, M-Pesa Phone Number, and Amount first.');
      return;
    }
    setStkBusy(true);
    try {
      const res = await apiFetch('/api/mpesa/stk-push', {
        method: 'POST',
        body: JSON.stringify(payForm),
      });
      setPaySuccess(res.customerMessage || 'M-Pesa PIN prompt sent to your phone! Waiting for confirmation...');
      // Poll status for up to ~45 seconds
      let attempts = 0;
      const timer = setInterval(async () => {
        attempts += 1;
        try {
          const st = await apiFetch(`/api/mpesa/status/${res.checkoutRequestId}`);
          if (st.status === 'Verified') {
            clearInterval(timer);
            setStkBusy(false);
            setPaySuccess(`M-Pesa payment confirmed! Receipt: ${st.reference_no}`);
            if (phoneInput.trim().length >= 4) handlePhoneLookup();
          } else if (st.status.includes('Failed') || attempts >= 15) {
            clearInterval(timer);
            setStkBusy(false);
            if (st.status.includes('Failed')) setPayError(`M-Pesa prompt was not completed: ${st.notes}`);
          }
        } catch {
          if (attempts >= 15) {
            clearInterval(timer);
            setStkBusy(false);
          }
        }
      }, 3000);
    } catch (err) {
      setStkBusy(false);
      setPayError(err.message);
    }
  };

  const submitNewPledge = async (e) => {
    e.preventDefault();
    setPaySuccess('');
    await apiFetch('/api/participant/pledges', {
      method: 'POST',
      body: JSON.stringify(pledgeForm),
    });
    setPaySuccess('Your new pledge has been registered! You can pay it anytime from your phone.');
    setPledgeForm((f) => ({ ...f, pledged_amount: '', notes: '' }));
    setPayMode('pay');
    if (phoneInput.trim().length >= 4) handlePhoneLookup();
  };

  const submitRecommendation = async (e) => {
    e.preventDefault();
    setRecSuccess('');
    await apiFetch('/api/participant/recommendations', {
      method: 'POST',
      body: JSON.stringify(recForm),
    });
    setRecSuccess('Thank you! Your recommendation has been sent to BFCM leadership.');
    setRecForm({ ...recForm, message: '' });
    onRefreshPublic?.();
  };

  return (
    <div className="min-h-screen bg-[#faf8f4] text-[#1d2422] pb-24 md:pb-12">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#143d34]/95 text-[#faf8f4] backdrop-blur border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#c9973b] text-[#143d34] flex items-center justify-center font-bold text-xl shrink-0 shadow-sm">
              ✝
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold truncate leading-tight tracking-wide">
                {settings.churchName || 'BIBLE FAITH COVENANT MINISTRIES'}
              </h1>
              <p className="text-[11px] text-[#d6e5df] truncate">
                Participant &amp; Member Portal • {branches.length} Branches
              </p>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#e6efe9]">
            <button onClick={() => scrollTo('home')} className="hover:text-[#e7bd6d] transition cursor-pointer">Home</button>
            <button onClick={() => scrollTo('branches')} className="hover:text-[#e7bd6d] transition cursor-pointer">Branches</button>
            <button onClick={() => scrollTo('program')} className="hover:text-[#e7bd6d] transition cursor-pointer">Programs</button>
            <button onClick={() => scrollTo('pledge')} className="hover:text-[#e7bd6d] transition cursor-pointer">Pay Pledges</button>
            <button onClick={() => scrollTo('recommend')} className="hover:text-[#e7bd6d] transition cursor-pointer">Recommend</button>
          </nav>

          <button
            onClick={onOpenAdmin}
            title="Authorized Leaders Portal"
            aria-label="Manager Portal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#d6e5df]/75 hover:text-white hover:bg-white/10 transition shrink-0 cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Urgent / Erupting Programs Alert Strip */}
      {urgentPrograms.length > 0 && (
        <div className="bg-amber-600 text-white px-4 py-2.5">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex items-center gap-2 font-semibold">
              <Flame className="w-4 h-4 shrink-0 animate-pulse" />
              <span>SPECIAL / ERUPTING PROGRAM: {urgentPrograms[0].title} ({urgentPrograms[0].start_date})</span>
            </div>
            <button onClick={() => scrollTo('program')} className="underline font-bold cursor-pointer">
              View Details →
            </button>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section id="sec-home" className="bg-gradient-to-br from-[#143d34] via-[#194c41] to-[#0f2f28] text-[#faf8f4] relative overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 py-10 sm:py-14 relative">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-[#c9973b]/40 text-[#f3d18d] text-xs font-medium mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{settings.yearlyTheme || '2026: Year of Covenant Grace & Expansion'}</span>
          </div>

          <h2 className="text-2xl sm:text-5xl font-bold leading-tight max-w-4xl mb-3 tracking-tight">
            {settings.churchName || 'BIBLE FAITH COVENANT MINISTRIES'}
          </h2>
          <p className="text-sm sm:text-lg text-[#d6e5df] max-w-2xl mb-7 leading-relaxed">
            {settings.tagline}
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => scrollTo('pledge')}
              className="px-5 py-3 rounded-xl bg-[#c9973b] hover:bg-[#b8862d] text-[#143d34] font-bold text-sm inline-flex items-center gap-2 transition cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              Pay Pledge / Support Church
            </button>
            <button
              onClick={() => scrollTo('branches')}
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm inline-flex items-center gap-2 border border-white/15 transition cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              Our Branches ({branches.length})
            </button>
            <button
              onClick={() => scrollTo('recommend')}
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm inline-flex items-center gap-2 border border-white/15 transition cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4" />
              Send Recommendation
            </button>
          </div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 space-y-12 mt-8">
        {/* Erupting / Urgent Special Programs Spotlight */}
        {urgentPrograms.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Flame className="w-5 h-5 text-amber-600" />
              <h3 className="text-xl font-bold">Special &amp; Erupting Programs</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {urgentPrograms.map((ev) => (
                <div key={ev.id} className="bg-amber-50 border-2 border-amber-400/70 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-600 text-white text-xs font-bold">
                      URGENT / SPECIAL
                    </span>
                    <span className="text-xs font-semibold text-amber-900">{ev.branch_name || 'All Branches'}</span>
                  </div>
                  <h4 className="font-bold text-lg text-amber-950">{ev.title}</h4>
                  <p className="text-sm text-amber-900/90 mt-1">{ev.description}</p>
                  <div className="text-xs text-amber-900 font-medium mt-3">
                    {ev.start_date}{ev.end_date && ev.end_date !== ev.start_date ? ` – ${ev.end_date}` : ''} • {ev.location}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Announcements */}
        {announcements.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Megaphone className="w-5 h-5 text-[#c9973b]" />
              <h3 className="text-xl font-bold">Ministry Announcements</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {announcements.map((a, idx) => (
                <div key={a.id || idx} className="bg-white rounded-2xl p-5 border border-[#e7e1d5] shadow-sm">
                  <span className="inline-block text-xs font-semibold text-[#143d34] bg-[#e8f0ec] px-2.5 py-1 rounded-full mb-2">
                    {a.date}
                  </span>
                  <h4 className="font-bold text-base mb-1.5">{a.title}</h4>
                  <p className="text-sm text-[#4e5b57] leading-relaxed">{a.text}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Phone Pledge & Payment Portal (Participant Side) */}
        <section id="sec-pledge" className="scroll-mt-20 bg-white rounded-3xl p-5 sm:p-8 border-2 border-[#143d34]/20 shadow-sm space-y-6">
          <div className="border-b border-[#f0ebe0] pb-4 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#c9973b] mb-1">
                  <Smartphone className="w-4 h-4" /> Participant Phone Giving &amp; Pledge Portal
                </div>
                <h3 className="text-xl sm:text-2xl font-bold">Pay Pledges &amp; Support the Church</h3>
                <p className="text-xs sm:text-sm text-[#4e5b57] mt-1">
                  Select your church/branch below to see its M-Pesa Phone Number, Till, or Business Number.
                </p>
              </div>
              {branches.length > 0 && (
                <label className="text-xs font-bold space-y-1 min-w-[230px]">
                  <span className="text-[#143d34]">Select Church / Branch</span>
                  <select
                    value={activeBranch?.branch_name || selectedBranchName}
                    onChange={(e) => handleSelectGivingBranch(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border-2 border-[#143d34]/30 bg-[#f5f8f6] text-sm font-semibold text-[#143d34]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.branch_name}>{b.branch_name}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {activeBranch && (
              <div className="text-xs font-semibold text-[#64716d]">
                Showing M-Pesa giving accounts for: <span className="text-[#143d34] font-bold">{activeBranch.branch_name}</span>
              </div>
            )}

            {/* Separate M-Pesa Channels for Selected Church: Phone Number, Till, Business Number */}
            <div className="grid gap-3 sm:grid-cols-3">
              {shownMpesaPhone && (
                <div className="p-3.5 rounded-2xl bg-[#e8f0ec] border border-[#143d34]/15 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#143d34]">M-Pesa Phone Number</div>
                    <div className="text-sm font-bold text-[#1d2422] truncate">{shownMpesaPhone}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(shownMpesaPhone);
                      setCopiedKey('phone');
                      setTimeout(() => setCopiedKey(''), 2000);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#143d34] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'phone' ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              )}

              {shownMpesaTill && (
                <div className="p-3.5 rounded-2xl bg-[#e8f0ec] border border-[#143d34]/15 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#143d34]">M-Pesa Till Number</div>
                    <div className="text-sm font-bold text-[#1d2422] truncate">{shownMpesaTill}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(shownMpesaTill);
                      setCopiedKey('till');
                      setTimeout(() => setCopiedKey(''), 2000);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#143d34] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'till' ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              )}

              {shownMpesaBiz && (
                <div className="p-3.5 rounded-2xl bg-[#e8f0ec] border border-[#143d34]/15 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#143d34]">Business No. (Paybill)</div>
                    <div className="text-sm font-bold text-[#1d2422] truncate">
                      {shownMpesaBiz}
                      {shownMpesaAcc ? ` • Acc: ${shownMpesaAcc}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(shownMpesaBiz);
                      setCopiedKey('biz');
                      setTimeout(() => setCopiedKey(''), 2000);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#143d34] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'biz' ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              )}
            </div>

            {!shownMpesaPhone && !shownMpesaTill && !shownMpesaBiz && (
              <div className="p-3 rounded-xl bg-[#faf8f4] border border-[#ece6da] text-xs text-[#64716d]">
                No M-Pesa number has been added for <strong>{activeBranch?.branch_name}</strong> yet. Contact the branch ({activeBranch?.phone || settings.phone}) or enter your slip below.
              </div>
            )}

            {settings.paybillInfo && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#faf8f4] border border-[#ece6da] text-xs text-[#4e5b57] font-medium">
                {settings.paybillInfo}
              </div>
            )}
          </div>

          {!mpesaConfigured && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs sm:text-sm space-y-1">
              <div className="font-bold">How to Pay Using Your Phone (M-Pesa):</div>
              <div>
                1. Send your offering, tithe, or pledge via M-Pesa using the Phone Number, Till, or Business Number above.
              </div>
              <div>
                2. Enter your details, choose which M-Pesa option you used, and paste the <strong>M-Pesa confirmation code</strong> below so church leaders can verify and record it immediately.
              </div>
            </div>
          )}

          {/* Phone Login Lookup */}
          <form onSubmit={handlePhoneLookup} className="bg-[#faf8f4] p-4 rounded-2xl border border-[#ece6da] flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <label className="flex-1 text-xs font-semibold space-y-1">
              <span>Log In With Your Phone Number (to view your pledges)</span>
              <input
                type="tel"
                required
                placeholder="e.g. 0712111222"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-white text-sm"
              />
            </label>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#143d34] hover:bg-[#0f2f28] text-white text-sm font-semibold cursor-pointer">
              Check My Pledges
            </button>
          </form>

          {lookupError && <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{lookupError}</div>}

          {participantData && (
            <div className="space-y-4 bg-[#f5f8f6] p-4 rounded-2xl border border-[#d6e5df]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm text-[#143d34]">
                  Welcome{participantData.member ? `, ${participantData.member.full_name}` : ''} ({phoneInput})
                </div>
                <span className="text-xs text-[#4e5b57]">
                  {participantData.pledges.length} pledge(s) • {participantData.payments.length} payment(s)
                </span>
              </div>

              {participantData.pledges.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {participantData.pledges.map((pl) => {
                    const rem = Math.max(0, Number(pl.pledged_amount) - Number(pl.paid_amount));
                    return (
                      <div key={pl.id} className="bg-white rounded-xl p-4 border border-[#e7e1d5] flex items-center justify-between gap-3">
                        <div>
                          <div className="font-bold text-sm">{pl.purpose}</div>
                          <div className="text-xs text-[#64716d]">{pl.branch_name}</div>
                          <div className="text-xs mt-1">
                            Paid: <strong className="text-emerald-700">{formatMoney(pl.paid_amount, currency)}</strong> / {formatMoney(pl.pledged_amount, currency)}
                          </div>
                          <div className="text-xs text-amber-800 font-semibold">Balance: {formatMoney(rem, currency)}</div>
                        </div>
                        {rem > 0 ? (
                          <button
                            type="button"
                            onClick={() => selectPledgeToPay(pl)}
                            className="px-3 py-2 rounded-xl bg-[#c9973b] text-[#143d34] text-xs font-bold shrink-0 cursor-pointer"
                          >
                            Pay Now
                          </button>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">Paid</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {participantData.payments.length > 0 && (
                <div className="text-xs space-y-1.5">
                  <div className="font-bold text-[#143d34]">Your Recent Phone Payments:</div>
                  {participantData.payments.slice(0, 4).map((pm) => (
                    <div key={pm.id} className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-[#ece6da]">
                      <span>{pm.purpose} • {pm.reference_no || pm.payment_method}</span>
                      <span className="flex items-center gap-2">
                        <strong>{formatMoney(pm.amount, currency)}</strong>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${pm.status === 'Verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {pm.status}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {paySuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{paySuccess}</span>
            </div>
          )}
          {payError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium">
              {payError}
            </div>
          )}

          {/* Switch between Pay Pledge / Support vs Make New Pledge */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPayMode('pay')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer ${payMode === 'pay' ? 'bg-[#143d34] text-white' : 'bg-[#faf8f4] border border-[#dcd4c6]'}`}
            >
              Pay Pledge / Send Offering Support
            </button>
            <button
              type="button"
              onClick={() => setPayMode('pledge')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer ${payMode === 'pledge' ? 'bg-[#143d34] text-white' : 'bg-[#faf8f4] border border-[#dcd4c6]'}`}
            >
              Make a New Pledge
            </button>
          </div>

          {payMode === 'pay' ? (
            <form onSubmit={submitPayment} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input required placeholder="Your Full Name *" value={payForm.payer_name} onChange={(e) => setPayForm({ ...payForm, payer_name: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              <input required type="tel" placeholder="Your Phone Number *" value={payForm.payer_phone} onChange={(e) => setPayForm({ ...payForm, payer_phone: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              <select value={payForm.branch_name} onChange={(e) => setPayForm({ ...payForm, branch_name: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
              </select>
              <select value={payForm.purpose} onChange={(e) => setPayForm({ ...payForm, purpose: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                <option>Pledge Payment</option>
                <option>Tithe</option>
                <option>General Offering</option>
                <option>Project Support</option>
                <option>Youth Contribution</option>
                <option>Thanksgiving</option>
              </select>
              <select value={payForm.project_id} onChange={(e) => setPayForm({ ...payForm, project_id: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                <option value="">(Optional) Link to Church Project</option>
                {projects.map((pr) => <option key={pr.id} value={pr.id}>{pr.title}</option>)}
              </select>
              <input required type="number" step="0.01" placeholder={`Amount (${currency}) *`} value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              <select value={payForm.payment_method} onChange={(e) => setPayForm({ ...payForm, payment_method: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                <option>M-Pesa Phone Number (Send Money)</option>
                <option>M-Pesa Till (Buy Goods)</option>
                <option>M-Pesa Business Number (Paybill)</option>
                <option>Bank Transfer</option>
                <option>Card</option>
                <option>Cash (Submit Slip)</option>
              </select>
              <input
                required={!mpesaConfigured}
                placeholder="M-Pesa Confirmation Code (e.g. SL94ABC123) *"
                value={payForm.reference_no}
                onChange={(e) => setPayForm({ ...payForm, reference_no: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm"
              />
              <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-2.5 pt-1">
                {mpesaConfigured && (
                  <button
                    type="button"
                    disabled={stkBusy}
                    onClick={triggerMpesaStk}
                    className="flex-1 min-w-[200px] py-2.5 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-sm cursor-pointer"
                  >
                    {stkBusy ? 'Waiting for M-Pesa PIN...' : 'Pay Instantly via M-Pesa STK Push'}
                  </button>
                )}
                <button type="submit" className="flex-1 min-w-[200px] py-2.5 px-5 rounded-xl bg-[#c9973b] hover:bg-[#b8862d] text-[#143d34] font-bold text-sm cursor-pointer">
                  Submit M-Pesa Payment to Church Leaders
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={submitNewPledge} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input required placeholder="Your Full Name *" value={pledgeForm.member_name} onChange={(e) => setPledgeForm({ ...pledgeForm, member_name: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              <input required type="tel" placeholder="Your Phone Number *" value={pledgeForm.phone} onChange={(e) => setPledgeForm({ ...pledgeForm, phone: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              <select value={pledgeForm.branch_name} onChange={(e) => setPledgeForm({ ...pledgeForm, branch_name: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
              </select>
              <input required placeholder="Pledge Purpose (e.g. Sanctuary Roof)" value={pledgeForm.purpose} onChange={(e) => setPledgeForm({ ...pledgeForm, purpose: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              <select value={pledgeForm.project_id} onChange={(e) => setPledgeForm({ ...pledgeForm, project_id: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
                <option value="">(Optional) Link to Church Project</option>
                {projects.map((pr) => <option key={pr.id} value={pr.id}>{pr.title}</option>)}
              </select>
              <input required type="number" step="0.01" placeholder={`Pledge Amount (${currency}) *`} value={pledgeForm.pledged_amount} onChange={(e) => setPledgeForm({ ...pledgeForm, pledged_amount: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              <input type="date" title="Target Completion Date" value={pledgeForm.due_date} onChange={(e) => setPledgeForm({ ...pledgeForm, due_date: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              <input placeholder="Notes (Optional)" value={pledgeForm.notes} onChange={(e) => setPledgeForm({ ...pledgeForm, notes: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
              <button type="submit" className="py-2.5 px-5 rounded-xl bg-[#143d34] hover:bg-[#0f2f28] text-white font-bold text-sm cursor-pointer">
                Register Pledge
              </button>
            </form>
          )}
        </section>

        {/* Church Branches under BIBLE FAITH COVENANT MINISTRIES */}
        <section id="sec-branches" className="scroll-mt-20">
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="w-5 h-5 text-[#143d34]" />
            <h3 className="text-xl font-bold">Our Church Branches</h3>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {branches.map((b) => (
              <div key={b.id} className="bg-white rounded-2xl p-5 border border-[#e7e1d5] shadow-sm flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-base">{b.branch_name}</h4>
                    {b.is_headquarters ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#c9973b]/20 text-[#8a6216] text-[11px] font-bold">HQ</span>
                    ) : null}
                  </div>
                  <div className="text-xs text-[#4e5b57] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#143d34]" /> {b.location || 'Location TBC'}
                  </div>
                  <div className="text-xs text-[#4e5b57]">Pastor: <strong>{b.pastor_in_charge || 'Ministry Team'}</strong></div>
                  <div className="text-xs text-[#64716d] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> {b.service_times}
                  </div>
                  {b.phone && (
                    <div className="text-xs text-[#143d34] font-semibold flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" /> {b.phone}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectGivingBranch(b.branch_name);
                    scrollTo('pledge');
                  }}
                  className="w-full py-2 rounded-xl bg-[#e8f0ec] hover:bg-[#d7e5dd] text-[#143d34] text-xs font-bold cursor-pointer"
                >
                  Give to This Church →
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Service Times */}
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-5 h-5 text-[#143d34]" />
            <h3 className="text-xl font-bold">Weekly Service Schedule</h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {serviceTimes.map((s, i) => (
              <div key={i} className="bg-white rounded-2xl p-4 border border-[#e7e1d5]">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#c9973b]">{s.day}</div>
                <div className="font-bold text-base mt-0.5">{s.name}</div>
                <div className="text-sm text-[#4e5b57] mt-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#143d34]" /> {s.time}
                </div>
                <div className="text-xs text-[#64716d] mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> {s.location}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Youth & Sunday School Departments */}
        <section id="sec-departments" className="scroll-mt-20">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-[#143d34]" />
            <h3 className="text-xl font-bold">Youth &amp; Sunday School Departments</h3>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="bg-white rounded-2xl p-6 border border-[#e7e1d5] shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-lg font-bold">Youth Fellowship Department</h4>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#e8f0ec] text-[#143d34]">Sundays 2:00 PM</span>
              </div>
              <div className="space-y-3">
                {youthActivities.slice(0, 3).map((act) => (
                  <div key={act.id} className="p-3 rounded-xl bg-[#faf8f4] border border-[#ece6da]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{act.title}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">{act.status}</span>
                    </div>
                    <div className="text-xs text-[#64716d] mt-1">{act.activity_date} • {act.location}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-[#e7e1d5] shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-lg font-bold">Sunday School Department</h4>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#e8f0ec] text-[#143d34]">Sundays 9:30 AM</span>
              </div>
              <div className="space-y-3">
                {sundaySchoolClasses.map((cls) => (
                  <div key={cls.id} className="p-3 rounded-xl bg-[#faf8f4] border border-[#ece6da] flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-[#143d34]" />
                        {cls.class_name} <span className="text-xs font-normal text-[#64716d]">({cls.age_range})</span>
                      </div>
                      <div className="text-xs text-[#64716d] mt-1">{cls.teacher_name} • {cls.room}</div>
                    </div>
                    <span className="text-xs font-semibold bg-white px-2.5 py-1 rounded-lg border border-[#e7e1d5]">{cls.student_count} kids</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Church Projects */}
        <section id="sec-projects" className="scroll-mt-20">
          <div className="flex items-center gap-2 mb-4">
            <Hammer className="w-5 h-5 text-[#143d34]" />
            <h3 className="text-xl font-bold">Church Development Projects</h3>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((p) => {
              const pct = p.target_amount > 0 ? Math.min(100, Math.round((p.raised_amount / p.target_amount) * 100)) : 0;
              return (
                <div key={p.id} className="bg-white rounded-2xl p-6 border border-[#e7e1d5] shadow-sm">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className="font-bold text-lg">{p.title}</h4>
                    <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">{p.status}</span>
                  </div>
                  <div className="text-xs font-semibold text-[#c9973b] mb-2">{p.branch_name || 'All Branches'}</div>
                  <p className="text-sm text-[#4e5b57] mb-4">{p.description}</p>
                  <div className="w-full h-3 rounded-full bg-[#ece6da] overflow-hidden mb-2">
                    <div className="h-full bg-[#143d34] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-xs sm:text-sm font-medium mb-3">
                    <span className="text-[#143d34] font-semibold">Raised: {formatMoney(p.raised_amount, currency)} ({pct}%)</span>
                    <span className="text-[#64716d]">Goal: {formatMoney(p.target_amount, currency)}</span>
                  </div>
                  <button
                    onClick={() => {
                      setPayMode('pay');
                      setPayForm((f) => ({ ...f, purpose: 'Project Support', project_id: p.id }));
                      scrollTo('pledge');
                    }}
                    className="w-full py-2 rounded-xl bg-[#e8f0ec] hover:bg-[#d7e5dd] text-[#143d34] text-xs font-bold cursor-pointer"
                  >
                    Support This Project →
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Yearly Program */}
        <section id="sec-program" className="scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#143d34]" />
              <h3 className="text-xl font-bold">Yearly &amp; Special Programs</h3>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full pb-1">
              {['All', 'All Church', 'Youth', 'Sunday School'].map((d) => (
                <button
                  key={d}
                  onClick={() => setDeptFilter(d)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                    deptFilter === d ? 'bg-[#143d34] text-white' : 'bg-white border border-[#e7e1d5] text-[#4e5b57]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPrograms.map((ev) => (
              <div key={ev.id} className={`rounded-2xl p-5 border shadow-sm flex flex-col justify-between ${ev.is_urgent ? 'bg-amber-50 border-amber-400' : 'bg-white border-[#e7e1d5]'}`}>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#c9973b]">
                      {ev.is_urgent ? '⚡ ERUPTING • ' : ''}{MONTHS[(ev.month || 1) - 1]} {ev.year}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#e8f0ec] text-[#143d34] font-medium">{ev.department}</span>
                  </div>
                  <h4 className="font-bold text-base mb-1">{ev.title}</h4>
                  <p className="text-xs text-[#4e5b57] mb-3 leading-relaxed">{ev.description}</p>
                </div>
                <div className="pt-3 border-t border-[#f0ebe0] flex items-center justify-between text-xs text-[#64716d]">
                  <span>{ev.start_date}</span>
                  <span>{ev.branch_name || ev.location}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Participant Recommendations Section */}
        <section id="sec-recommend" className="scroll-mt-20 bg-white rounded-3xl p-5 sm:p-8 border border-[#e7e1d5] shadow-sm space-y-5">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-5 h-5 text-[#143d34]" />
            <div>
              <h3 className="text-xl font-bold">Member Recommendations &amp; Suggestions</h3>
              <p className="text-xs sm:text-sm text-[#64716d]">Suggest new programs, church improvements, or support ideas to BFCM leaders</p>
            </div>
          </div>

          {recSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
              {recSuccess}
            </div>
          )}

          <form onSubmit={submitRecommendation} className="grid gap-3 sm:grid-cols-2">
            <input required placeholder="Your Name *" value={recForm.sender_name} onChange={(e) => setRecForm({ ...recForm, sender_name: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <input type="tel" placeholder="Phone Number (Optional)" value={recForm.sender_phone} onChange={(e) => setRecForm({ ...recForm, sender_phone: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <select value={recForm.branch_name} onChange={(e) => setRecForm({ ...recForm, branch_name: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
              {branches.map((b) => <option key={b.id} value={b.branch_name}>{b.branch_name}</option>)}
            </select>
            <select value={recForm.category} onChange={(e) => setRecForm({ ...recForm, category: e.target.value })} className="px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm">
              <option>Program Suggestion</option>
              <option>Church Improvement</option>
              <option>Youth / Sunday School</option>
              <option>Welfare / Support</option>
              <option>General Recommendation</option>
            </select>
            <textarea required rows={3} placeholder="Write your recommendation or suggestion for the church..." value={recForm.message} onChange={(e) => setRecForm({ ...recForm, message: e.target.value })} className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#dcd4c6] bg-[#faf8f4] text-sm" />
            <div className="sm:col-span-2 flex justify-end">
              <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#143d34] hover:bg-[#0f2f28] text-white font-semibold text-sm cursor-pointer">
                Submit Recommendation
              </button>
            </div>
          </form>

          {publicRecommendations.length > 0 && (
            <div className="pt-4 border-t border-[#f0ebe0] space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#64716d]">Reviewed Recommendations &amp; Leadership Responses</div>
              <div className="grid gap-3 sm:grid-cols-2">
                {publicRecommendations.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl bg-[#faf8f4] border border-[#ece6da] text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#143d34]">{r.sender_name} • {r.category}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">{r.status}</span>
                    </div>
                    <p className="text-[#1d2422]">{r.message}</p>
                    {r.leader_reply && (
                      <div className="p-2 rounded-lg bg-white border border-[#e7e1d5] text-[#143d34]">
                        <strong>Leader Reply:</strong> {r.leader_reply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Contact & Footer */}
        <section className="bg-[#143d34] text-[#faf8f4] rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2 text-sm">
            <h3 className="text-xl font-bold">{settings.churchName || 'BIBLE FAITH COVENANT MINISTRIES'}</h3>
            <div className="flex items-center gap-2 text-[#d6e5df]"><MapPin className="w-4 h-4 text-[#c9973b]" /> {settings.address}</div>
            <div className="flex items-center gap-2 text-[#d6e5df]"><Phone className="w-4 h-4 text-[#c9973b]" /> {settings.phone}</div>
            <div className="flex items-center gap-2 text-[#d6e5df]"><Mail className="w-4 h-4 text-[#c9973b]" /> {settings.email}</div>
          </div>
          <button
            onClick={onOpenAdmin}
            title="Authorized Leaders Portal"
            aria-label="Manager Portal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </section>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#e7e1d5] px-1 py-1.5 flex items-center justify-around">
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'branches', label: 'Branches', icon: Building2 },
          { id: 'pledge', label: 'Pledges', icon: CreditCard },
          { id: 'program', label: 'Program', icon: Calendar },
          { id: 'recommend', label: 'Suggest', icon: MessageSquarePlus },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              onClick={() => scrollTo(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-medium ${
                active ? 'text-[#143d34] font-bold' : 'text-[#64716d]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
