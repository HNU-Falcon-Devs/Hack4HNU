import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid
} from 'recharts';
import { api } from '../services/api';
import TeamAnalyticsCharts from '../components/TeamAnalyticsCharts';

function formatChartTime(ts) {
  if (!ts) return '00:00';
  const d = new Date(String(ts).replace(' ', 'T'));
  if (!isNaN(d.getTime())) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  const m = String(ts).match(/(\d{2}:\d{2})/);
  return m ? m[1] : String(ts);
}

export default function ProfilePage({ user }) {
  const [data, setData] = useState(null);
  const [showSolvesModal, setShowSolvesModal] = useState(false);

  useEffect(() => {
    loadProfileData();
  }, []);

  const loadProfileData = async () => {
    const res = await api.getLeaderboard();
    if (res) setData(res);
  };

  const team = data?.team;
  const members = team?.members || [];
  const myMember = members.find(m => m.username === user?.username) || {
    username: user?.username,
    points: 0,
    solves: 0
  };

  // Strictly only this participant's solves
  const mySolves = (team?.solved_challenges || []).filter(ch => ch.solved_by === user?.username);
  const myPoints = myMember.points ?? mySolves.reduce((sum, ch) => sum + Number(ch.points || 0), 0);
  const mySolvedCount = myMember.solves ?? mySolves.length;

  // Chronological score progression strictly for this participant
  const chronoSolves = [...mySolves].sort((a, b) => {
    const ta = new Date(String(a.solved_at || '').replace(' ', 'T')).getTime() || 0;
    const tb = new Date(String(b.solved_at || '').replace(' ', 'T')).getTime() || 0;
    return ta - tb;
  });

  const playerKey = user?.username || 'You';
  let runningScore = 0;
  const chartSeries = [];
  if (chronoSolves.length > 0) {
    chartSeries.push({ time: 'Start', [playerKey]: 0 });
    chronoSolves.forEach((sc) => {
      runningScore += Number(sc.points || 0);
      chartSeries.push({
        time: formatChartTime(sc.solved_at),
        [playerKey]: runningScore
      });
    });
  } else {
    chartSeries.push({ time: 'Start', [playerKey]: 0 });
    chartSeries.push({ time: 'Now', [playerKey]: 0 });
  }

  return (
    <div className="space-y-6">

      {/* Big Participant Name at the very top (matching Team page UI) */}
      <div className="text-center pt-2 pb-1">
        <h1 className="text-3xl sm:text-5xl font-black text-slate-100 tracking-tight">
          {user?.username}
        </h1>
        <p className="text-xs font-mono text-slate-400 mt-1.5">
          {myPoints} PTS &bull; {mySolvedCount} Solved
          {user?.team_name ? ` • ${user.team_name}` : ''}
        </p>
      </div>

      {/* CTFd-style Score Progression Graph & Player / Score Table */}
      <div className="bg-[#222a38]/80 backdrop-blur-md border border-[#344054] rounded-2xl p-6 shadow-sm space-y-6">
        <div className="text-center">
          <h2 className="text-sm font-mono font-bold text-slate-200 tracking-wide">
            Personal Solve Progression
          </h2>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartSeries} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid stroke="#344054" strokeDasharray="3 3" vertical={false} opacity={0.45} />
              <XAxis
                dataKey="time"
                stroke="#94a3b8"
                fontSize={11}
                fontFamily="monospace"
                tickLine={false}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={11}
                fontFamily="monospace"
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#151b24',
                  borderColor: '#344054',
                  borderRadius: '0.75rem',
                  color: '#f1f5f9',
                  fontFamily: 'monospace',
                  fontSize: '12px'
                }}
              />
              <Legend
                verticalAlign="bottom"
                height={32}
                iconType="circle"
                wrapperStyle={{ fontSize: '12px', fontFamily: 'monospace', color: '#cbd5e1' }}
              />
              <Line
                type="monotone"
                dataKey={playerKey}
                name={playerKey}
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ r: 3.5, strokeWidth: 1.5 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Single-Participant Players & Score Table (Click player to view their solves) */}
        <div className="overflow-x-auto border border-[#344054] rounded-xl bg-[#151b24]/30">
          <table className="w-full text-left text-sm text-white">
            <thead className="bg-[#151b24]/80 text-white border-b border-[#344054] font-mono text-xs uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3.5">Players</th>
                <th className="px-6 py-3.5 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#344054]/60 text-white">
              <tr className="odd:bg-[#222a38]/50 even:bg-[#222a38]/20 hover:bg-[#293244]/70 transition-colors">
                <td className="px-6 py-3.5">
                  <button
                    type="button"
                    onClick={() => setShowSolvesModal(true)}
                    className="inline-flex items-center space-x-2 text-left group"
                  >
                    <span className="font-semibold text-white group-hover:underline transition-colors">
                      {user?.username}
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-[#006633] text-white px-2 py-0.5 rounded-full">
                      YOU
                    </span>
                  </button>
                </td>
                <td className="px-6 py-3.5 text-right font-mono font-bold text-white">
                  {myPoints}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Personal Analytics: CTFd Solves/Fails & Category Breakdown Bars */}
      <TeamAnalyticsCharts charts={data?.personal_charts || data?.charts} solvedChallenges={mySolves} />

      {/* Personal Solves Modal (when clicking player name) */}
      {showSolvesModal && createPortal(
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="ios-modal-enter bg-[#222a38] border border-[#344054] rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-[#1c2330] border-b border-[#344054]">
              <div>
                <h3 className="text-base font-bold text-slate-100 font-mono">
                  {user?.username} (You)
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  {mySolves.length} Solved &bull; {myPoints} PTS
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSolvesModal(false)}
                className="text-slate-400 hover:text-slate-100 p-1 rounded-lg hover:bg-[#2a3446] transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-6 max-h-[65vh] overflow-y-auto">
              {mySolves.length === 0 ? (
                <p className="text-center py-8 text-xs font-mono text-slate-400">
                  You haven&apos;t solved any challenges yet.
                </p>
              ) : (
                <div className="overflow-x-auto border border-[#344054] rounded-xl">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-[#151b24] text-slate-400 border-b border-[#344054] uppercase text-[11px]">
                      <tr>
                        <th className="px-4 py-3">Challenge</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Points</th>
                        <th className="px-4 py-3">Solved At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#344054]/60">
                      {mySolves.map((ch, idx) => (
                        <tr key={idx} className="hover:bg-[#293244]/50">
                          <td className="px-4 py-3 font-sans font-bold text-slate-100 text-sm">{ch.title}</td>
                          <td className="px-4 py-3 text-slate-300">{ch.category}</td>
                          <td className="px-4 py-3 font-bold text-[#eab308]">+{ch.points}</td>
                          <td className="px-4 py-3 text-slate-400 text-[11px]">{ch.solved_at}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
