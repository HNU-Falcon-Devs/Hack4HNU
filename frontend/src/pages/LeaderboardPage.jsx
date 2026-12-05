import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid
} from 'recharts';
import { api } from '../services/api';
import TeamAnalyticsCharts from '../components/TeamAnalyticsCharts';

const MEMBER_COLORS = ['#10b981', '#eab308', '#38bdf8', '#a78bfa'];

function formatChartTime(ts) {
  if (!ts) return '00:00';
  const d = new Date(String(ts).replace(' ', 'T'));
  if (!isNaN(d.getTime())) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  const m = String(ts).match(/(\d{2}:\d{2})/);
  return m ? m[1] : String(ts);
}

export default function LeaderboardPage({ currentUser }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [adminTab, setAdminTab] = useState('teams');
  const [search, setSearch] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [adminTargetModal, setAdminTargetModal] = useState(null);
  const [adminTargetSolves, setAdminTargetSolves] = useState([]);
  const [adminTargetLoading, setAdminTargetLoading] = useState(false);

  const openAdminTargetSolves = async (type, id, label, points) => {
    setAdminTargetModal({ type, id, label, points });
    setAdminTargetSolves([]);
    setAdminTargetLoading(true);
    const res = await api.getAdminTargetSolves(type, id, label);
    if (res?.status === 'success' && Array.isArray(res.solves)) {
      setAdminTargetSolves(res.solves);
    }
    setAdminTargetLoading(false);
  };

  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    setLoading(true);
    const res = await api.getLeaderboard();
    setData(res);
    setLoading(false);
  };

  const getRankBadge = (rank) => {
    if (rank === 1) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-yellow-400/15 border border-yellow-400/50 text-yellow-300 font-mono font-black">
          #1
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-300/15 border border-slate-300/50 text-slate-200 font-mono font-black">
          #2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/50 text-amber-400 font-mono font-black">
          #3
        </span>
      );
    }
    return <span className="font-mono text-white font-bold pl-2">#{rank}</span>;
  };

  const getTopRankRowAccent = (rank) => {
    if (rank === 1) return 'border-l-4 border-l-yellow-400';
    if (rank === 2) return 'border-l-4 border-l-slate-300';
    if (rank === 3) return 'border-l-4 border-l-amber-500';
    return '';
  };

  // -------------------------------------------------------------
  // PARTICIPANT CTFd TEAM VIEW (Big Team Name + Line Chart + Players/Score + Analytics)
  // -------------------------------------------------------------
  if (!isAdmin) {
    const team = data?.team || {
      team_name: currentUser?.team_name || 'Team Alpha',
      total_points: 0,
      challenges_solved: 0,
      members: [
        { username: currentUser?.username || 'cyberspartan', points: 0, solves: 0 },
      ],
      solved_challenges: []
    };

    const members = (team.members || []).slice(0, 4);
    const sortedMembers = [...members].sort((a, b) => (b.points || 0) - (a.points || 0));

    // Chronological score progression per player from actual team solves
    const chronoSolves = [...(team.solved_challenges || [])].sort((a, b) => {
      const ta = new Date(String(a.solved_at || '').replace(' ', 'T')).getTime() || 0;
      const tb = new Date(String(b.solved_at || '').replace(' ', 'T')).getTime() || 0;
      return ta - tb;
    });

    const runningPoints = {};
    members.forEach((m) => {
      runningPoints[m.username] = 0;
    });

    const chartSeries = [];
    if (chronoSolves.length > 0) {
      chartSeries.push({ time: 'Start', ...runningPoints });
      chronoSolves.forEach((sc) => {
        const solver = sc.solved_by;
        if (solver && runningPoints[solver] === undefined) {
          runningPoints[solver] = 0;
        }
        if (solver) {
          runningPoints[solver] += Number(sc.points || 0);
        }
        chartSeries.push({
          time: formatChartTime(sc.solved_at),
          ...runningPoints
        });
      });
    } else {
      chartSeries.push({ time: 'Start', ...runningPoints });
      chartSeries.push({ time: 'Now', ...runningPoints });
    }

    const selectedPlayerSolves = selectedPlayer
      ? (team.solved_challenges || []).filter(ch => ch.solved_by === selectedPlayer.username)
      : [];

    return (
      <div className="space-y-6">

        {/* Big Team Name at the very top */}
        <div className="text-center pt-2 pb-1">
          <h1 className="text-3xl sm:text-5xl font-black text-slate-100 tracking-tight">
            {team.team_name}
          </h1>
          <p className="text-xs font-mono text-slate-400 mt-1.5">
            {team.total_points} PTS &bull; {team.challenges_solved} Solved
          </p>
        </div>

        {/* CTFd-style Scoreboard Graph & Players / Score Table */}
        <div className="bg-[#222a38]/80 backdrop-blur-md border border-[#344054] rounded-2xl p-6 shadow-sm space-y-6">
          <div className="text-center">
            <h2 className="text-sm font-mono font-bold text-slate-200 tracking-wide">
              Team Solve Progression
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
                {members.map((member, idx) => (
                  <Line
                    key={member.username}
                    type="monotone"
                    dataKey={member.username}
                    name={member.username}
                    stroke={MEMBER_COLORS[idx % MEMBER_COLORS.length]}
                    strokeWidth={2.5}
                    dot={{ r: 3.5, strokeWidth: 1.5 }}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Players & Score Table (Click player to inspect their solves) */}
          <div className="overflow-x-auto border border-[#344054] rounded-xl bg-[#151b24]/30">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#151b24]/80 text-white border-b border-[#344054] font-mono text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Players</th>
                  <th className="px-6 py-3.5 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#344054]/60 text-white">
                {sortedMembers.map((member, idx) => {
                  const isMe = member.username === currentUser?.username;
                  return (
                    <tr
                      key={member.username || idx}
                      className="odd:bg-[#222a38]/50 even:bg-[#222a38]/20 hover:bg-[#293244]/70 transition-colors"
                    >
                      <td className="px-6 py-3.5">
                        <button
                          type="button"
                          onClick={() => setSelectedPlayer(member)}
                          className="inline-flex items-center space-x-2 text-left group"
                        >
                          <span className="font-semibold text-white group-hover:underline transition-colors">
                            {member.username}
                          </span>
                          {isMe && (
                            <span className="text-[10px] font-mono font-bold bg-[#006633] text-white px-2 py-0.5 rounded-full">
                              YOU
                            </span>
                          )}
                        </button>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono font-bold text-white">
                        {member.points ?? 0}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Team Analytics (CTFd Solves/Fails & Category Breakdown Bars) */}
        <TeamAnalyticsCharts charts={data?.charts} solvedChallenges={team.solved_challenges} />

        {/* Player Solves Modal (shows ONLY what the clicked player solved) */}
        {selectedPlayer && createPortal(
          <div className="fixed inset-0 z-50 overflow-y-auto bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="ios-modal-enter bg-[#222a38] border border-[#344054] rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 bg-[#1c2330] border-b border-[#344054]">
                <div>
                  <h3 className="text-base font-bold text-slate-100 font-mono">
                    {selectedPlayer.username}
                    {selectedPlayer.username === currentUser?.username ? ' (You)' : ''}
                  </h3>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    {selectedPlayerSolves.length} Solved &bull; {selectedPlayer.points ?? 0} PTS
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlayer(null)}
                  className="text-slate-400 hover:text-slate-100 p-1 rounded-lg hover:bg-[#2a3446] transition-colors"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 max-h-[65vh] overflow-y-auto">
                {selectedPlayerSolves.length === 0 ? (
                  <p className="text-center py-8 text-xs font-mono text-slate-400">
                    No challenges solved by {selectedPlayer.username} yet.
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
                        {selectedPlayerSolves.map((ch, idx) => (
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

  // -------------------------------------------------------------
  // ADMINISTRATOR VIEW: Full Tournament Scoreboard
  // -------------------------------------------------------------
  const teamsList = data?.teams || [];
  const individualsList = data?.individuals || [];

  const filteredTeams = teamsList.filter(t =>
    t.team_name.toLowerCase().includes(search.toLowerCase())
  );

  const filteredIndividuals = individualsList.filter(i =>
    i.username.toLowerCase().includes(search.toLowerCase()) ||
    (i.team_name && i.team_name.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">

      {/* Admin Tab Switcher & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b border-[#344054] pb-3">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setAdminTab('teams')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${adminTab === 'teams'
              ? 'bg-[#006633] text-white shadow-sm'
              : 'text-slate-300 hover:text-slate-100 hover:bg-[#222a38]'
              }`}
          >
            Team Rankings
          </button>

          <button
            onClick={() => setAdminTab('individuals')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${adminTab === 'individuals'
              ? 'bg-[#006633] text-white shadow-sm'
              : 'text-slate-300 hover:text-slate-100 hover:bg-[#222a38]'
              }`}
          >
            Individual Rankings
          </button>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search teams or users..."
            className="w-full bg-[#151b24] border border-[#344054] focus:border-[#10b981] rounded-xl px-4 py-2 text-xs font-mono text-slate-100 placeholder-slate-500 transition-colors focus:outline-none"
          />
        </div>
      </div>

      {/* TEAMS RANKING TABLE */}
      {adminTab === 'teams' && (
        <div key="teams" className="ios-page-enter bg-[#151b24]/40 border border-[#344054] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono text-white">
              <thead className="bg-[#151b24]/80 text-white border-b border-[#344054] uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-4">Rank</th>
                  <th className="px-6 py-4">Team Name</th>
                  <th className="px-6 py-4">Total Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#344054]/60 text-white">
                {loading ? (
                  <tr>
                    <td colSpan="3" className="px-6 py-12 text-center text-white/70">
                      Computing team rankings...
                    </td>
                  </tr>
                ) : filteredTeams.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="px-6 py-12 text-center text-white/70">
                      No teams match your search.
                    </td>
                  </tr>
                ) : (
                  filteredTeams.map((t) => (
                    <tr
                      key={t.team_id}
                      onClick={() => openAdminTargetSolves('team', t.team_id, t.team_name, t.total_points)}
                      className={`odd:bg-[#222a38]/50 even:bg-[#222a38]/20 hover:bg-[#293244]/70 transition-colors cursor-pointer ${getTopRankRowAccent(t.rank)}`}
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-white">
                        {getRankBadge(t.rank)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-bold text-white hover:underline font-sans transition-colors">
                          {t.team_name}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-bold text-white">
                          {t.total_points} <span className="text-[10px] font-normal text-white/80">PTS</span>
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INDIVIDUAL SCORING TABLE */}
      {adminTab === 'individuals' && (
        <div key="individuals" className="ios-page-enter bg-[#151b24]/40 border border-[#344054] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono text-white">
              <thead className="bg-[#151b24]/80 text-white border-b border-[#344054] uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-4">Rank</th>
                  <th className="px-6 py-4">Participant</th>
                  <th className="px-6 py-4">Team</th>
                  <th className="px-6 py-4">Individual Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#344054]/60 text-white">
                {loading ? (
                  <tr>
                    <td colSpan="4" className="px-6 py-12 text-center text-white/70">
                      Computing participant scores...
                    </td>
                  </tr>
                ) : filteredIndividuals.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="px-6 py-12 text-center text-white/70">
                      No participants match your search.
                    </td>
                  </tr>
                ) : (
                  filteredIndividuals.map((ind) => (
                    <tr
                      key={ind.user_id}
                      onClick={() => openAdminTargetSolves('user', ind.user_id, ind.username, ind.total_points)}
                      className={`odd:bg-[#222a38]/50 even:bg-[#222a38]/20 hover:bg-[#293244]/70 transition-colors cursor-pointer ${getTopRankRowAccent(ind.rank)}`}
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-white">
                        {getRankBadge(ind.rank)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-bold text-white hover:underline font-sans transition-colors">
                          {ind.username}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-white font-medium">
                          {ind.team_name}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-bold text-white">
                          {ind.total_points} <span className="text-[10px] font-normal text-white/80">PTS</span>
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Admin Target Solves Modal (shown only when clicking a team or participant) */}
      {adminTargetModal && createPortal(
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="ios-modal-enter bg-[#222a38] border border-[#344054] rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-[#1c2330] border-b border-[#344054]">
              <div>
                <h3 className="text-base font-bold text-slate-100 font-mono">
                  {adminTargetModal.label}
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  {adminTargetModal.type === 'team' ? 'Team Solved Challenges' : 'Participant Solved Challenges'} &bull; {adminTargetModal.points ?? 0} PTS
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdminTargetModal(null)}
                className="text-slate-400 hover:text-slate-100 p-1 rounded-lg hover:bg-[#2a3446] transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-6 max-h-[65vh] overflow-y-auto">
              {adminTargetLoading ? (
                <p className="text-center py-8 text-xs font-mono text-slate-400">
                  Loading solved challenges...
                </p>
              ) : adminTargetSolves.length === 0 ? (
                <p className="text-center py-8 text-xs font-mono text-slate-400">
                  No solved challenges recorded for {adminTargetModal.label} yet.
                </p>
              ) : (
                <div className="overflow-x-auto border border-[#344054] rounded-xl">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-[#151b24] text-slate-400 border-b border-[#344054] uppercase text-[11px]">
                      <tr>
                        <th className="px-4 py-3">Challenge</th>
                        <th className="px-4 py-3">Category</th>
                        {adminTargetModal.type === 'team' && <th className="px-4 py-3">Solved By</th>}
                        <th className="px-4 py-3">Points</th>
                        <th className="px-4 py-3">Solved At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#344054]/60">
                      {adminTargetSolves.map((ch, idx) => (
                        <tr key={idx} className="hover:bg-[#293244]/50">
                          <td className="px-4 py-3 font-sans font-bold text-slate-100 text-sm">{ch.title}</td>
                          <td className="px-4 py-3 text-slate-300">{ch.category}</td>
                          {adminTargetModal.type === 'team' && (
                            <td className="px-4 py-3 text-[#10b981] font-semibold">{ch.solved_by}</td>
                          )}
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
