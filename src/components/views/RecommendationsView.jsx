import React, { useEffect, useState } from 'react';
import { MessageSquare, Trash2, Send } from 'lucide-react';
import { apiFetch } from '../../api.js';

export default function RecommendationsView() {
  const [rows, setRows] = useState([]);
  const [replyMap, setReplyMap] = useState({});

  const load = () => apiFetch('/api/recommendations').then((res) => {
    setRows(res);
    const map = {};
    res.forEach((r) => { map[r.id] = r.leader_reply || ''; });
    setReplyMap(map);
  }).catch(console.error);

  useEffect(() => { load(); }, []);

  const updateRec = async (rec, status) => {
    await apiFetch(`/api/recommendations/${rec.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, leader_reply: replyMap[rec.id] ?? rec.leader_reply }),
    });
    load();
  };

  const deleteRec = async (id) => {
    if (!confirm('Delete this recommendation?')) return;
    await apiFetch(`/api/recommendations/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">Member Recommendations &amp; Feedback</h2>
        <p className="text-xs sm:text-sm text-[#64716d]">Suggestions sent by church participants from their phones</p>
      </div>

      <div className="space-y-4">
        {rows.length === 0 && (
          <div className="bg-white rounded-2xl p-8 text-center text-sm text-[#64716d] border border-[#e7e1d5]">
            No recommendations received yet.
          </div>
        )}
        {rows.map((r) => (
          <div key={r.id} className={`rounded-2xl p-5 border space-y-3 ${r.status === 'New' ? 'bg-amber-50/50 border-amber-300' : 'bg-white border-[#e7e1d5]'}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#143d34]" />
                  <span className="font-bold text-sm">{r.sender_name}</span>
                  {r.sender_phone && <span className="text-xs text-[#64716d]">({r.sender_phone})</span>}
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#e8f0ec] text-[#143d34] font-semibold">{r.category}</span>
                </div>
                <div className="text-xs text-[#64716d] mt-0.5">{r.branch_name} • {r.created_at}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                  r.status === 'New' ? 'bg-amber-200 text-amber-900' : r.status === 'Adopted' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-800'
                }`}>
                  {r.status}
                </span>
                <button onClick={() => deleteRec(r.id)} className="p-1 text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>

            <p className="text-sm text-[#1d2422] bg-[#faf8f4] p-3 rounded-xl border border-[#ece6da]">{r.message}</p>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                placeholder="Write leadership reply (visible on participant site when Reviewed/Adopted)..."
                value={replyMap[r.id] || ''}
                onChange={(e) => setReplyMap({ ...replyMap, [r.id]: e.target.value })}
                className="flex-1 px-3 py-2 rounded-xl border border-[#dcd4c6] bg-white text-xs sm:text-sm"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => updateRec(r, 'Reviewed')}
                  className="px-3.5 py-2 rounded-xl bg-[#143d34] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Reply &amp; Review
                </button>
                <button
                  onClick={() => updateRec(r, 'Adopted')}
                  className="px-3.5 py-2 rounded-xl bg-[#c9973b] text-[#143d34] text-xs font-bold cursor-pointer"
                >
                  Mark Adopted
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
