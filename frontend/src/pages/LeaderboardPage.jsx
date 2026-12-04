import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import TeamAnalyticsCharts from '../components/TeamAnalyticsCharts';

export default function LeaderboardPage({ currentUser }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [adminTab, setAdminTab] = useState('teams');
  const [search, setSearch] = useState('');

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
      return <span className="text-[#eab308] font-black font-mono">#1</span>;
    }
    if (rank === 2) {
      return <span className="text-slate-300 font-bold font-mono">#2</span>;
    }
    if (rank === 3) {
      return <span className="text-amber-500 font-bold font-mono">#3</span>;
    }
    return <span className="font-mono text-slate-400 font-medium">#{rank}</span>;
  };

  // -------------------------------------------------------------
  // PARTICIPANT CTFd TEAM & SOLVE STATISTICS VIEW (Isolated to Own Team)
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

    return (
      <div className="space-y-6">

        {/* Header Banner */}
        <div className="bg-[#222a38] border border-[#344054] rounded-2xl p-6 sm:p-7 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden">

          <div className="pt-1">
            <div className="flex items-center space-x-2 text-[#10b981] font-mono text-xs mb-1 font-bold">
              <span className="uppercase tracking-wider">CTFd Team Overview &amp; Solve Statistics</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-100 tracking-tight">
              {team.team_name}
            </h1>
          </div>

          <div className="bg-[#151b24] border border-[#344054] px-5 py-3 rounded-xl flex items-center space-x-6">
            <div>
              <div className="text-[10px] uppercase font-mono text-slate-400 font-bold">Team Score</div>
              <div className="text-2xl font-black font-mono text-[#eab308]">
                {team.total_points} <span className="text-xs text-slate-400">PTS</span>
              </div>
            </div>
            <div className="border-l border-[#344054] pl-5">
              <div className="text-[10px] uppercase font-mono text-slate-400 font-bold">Solves</div>
              <div className="text-2xl font-black font-mono text-[#10b981]">
                {team.challenges_solved} <span className="text-xs text-slate-400">Flags</span>
              </div>
            </div>
          </div>
        </div>

        {/* Team Members Breakdown */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 font-mono">
            Team Members ({team.members.length})
          </h2>

          <div className={`grid grid-cols-1 gap-4 ${team.members.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
            {team.members.map((member, idx) => {
              const isMe = member.username === currentUser?.username;
              return (
                <div
                  key={idx}
                  className={`bg-[#222a38] border rounded-2xl p-5 shadow-sm flex flex-col justify-between transition-colors ${isMe
                    ? 'border-[#10b981]'
                    : 'border-[#344054] hover:border-[#eab308]'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#eab308]">
                      Member {idx + 1}
                    </span>
                    {isMe && (
                      <span className="text-[10px] font-mono font-bold bg-[#006633] text-white px-2 py-0.5 rounded-full">
                        YOU
                      </span>
                    )}
                  </div>

                  <div className="my-3">
                    <h3 className={`text-base font-bold truncate ${isMe ? 'text-[#10b981]' : 'text-slate-100'}`}>
                      {member.username}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                      {member.solves} challenges solved
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#344054] flex items-center justify-between">
                    <span className="text-[10px] uppercase font-mono text-slate-400">Contribution</span>
                    <span className="text-base font-mono font-bold text-slate-100">
                      +{member.points} PTS
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Team Analytics (Flag Accuracy & Submission Volume Timeline) */}
        <TeamAnalyticsCharts charts={data?.charts} />

        {/* Challenges Solved by This Team */}
        <div className="bg-[#222a38] border border-[#344054] rounded-2xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 bg-[#1c2330] border-b border-[#344054] flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-mono">
              Challenges Solved by {team.team_name}
            </h3>
            <span className="text-xs font-mono text-slate-400">
              {team.solved_challenges?.length || 0} Solved
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#151b24] text-slate-400 border-b border-[#344054] uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-3.5">Challenge Title</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Points</th>
                  <th className="px-6 py-3.5">Solved By</th>
                  <th className="px-6 py-3.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#344054]/60">
                {(!team.solved_challenges || team.solved_challenges.length === 0) ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-12 text-center text-slate-400 font-mono">
                      No challenges solved yet. Work with your teammates to discover flags!
                    </td>
                  </tr>
                ) : (
                  team.solved_challenges.map((ch, idx) => (
                    <tr key={idx} className="hover:bg-[#293244]/50 transition-colors">
                      <td className="px-6 py-3.5 whitespace-nowrap font-bold text-slate-100 font-sans text-sm">
                        {ch.title}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#151b24] border border-[#344054] text-slate-300 font-bold uppercase">
                          {ch.category}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap font-bold text-[#10b981]">
                        +{ch.points} PTS
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        <span className={`font-semibold ${ch.solved_by === currentUser?.username ? 'text-[#10b981]' : 'text-slate-300'}`}>
                          {ch.solved_by} {ch.solved_by === currentUser?.username ? '(You)' : ''}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-400 text-[11px]">
                        {ch.solved_at}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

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
        <div className="bg-[#222a38] border border-[#344054] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#151b24] text-slate-400 border-b border-[#344054] uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-4">Rank</th>
                  <th className="px-6 py-4">Team Name</th>
                  <th className="px-6 py-4">Total Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#344054]/60">
                {loading ? (
                  <tr>
                    <td colSpan="3" className="px-6 py-12 text-center text-slate-400">
                      Computing team rankings...
                    </td>
                  </tr>
                ) : filteredTeams.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="px-6 py-12 text-center text-slate-400">
                      No teams match your search.
                    </td>
                  </tr>
                ) : (
                  filteredTeams.map((t) => (
                    <tr key={t.team_id} className="hover:bg-[#293244]/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getRankBadge(t.rank)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-bold text-slate-100 font-sans">
                          {t.team_name}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-bold text-[#eab308]">
                          {t.total_points} <span className="text-[10px] font-normal text-slate-400">PTS</span>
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
        <div className="bg-[#222a38] border border-[#344054] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#151b24] text-slate-400 border-b border-[#344054] uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-4">Rank</th>
                  <th className="px-6 py-4">Participant</th>
                  <th className="px-6 py-4">Team</th>
                  <th className="px-6 py-4">Individual Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#344054]/60">
                {loading ? (
                  <tr>
                    <td colSpan="4" className="px-6 py-12 text-center text-slate-400">
                      Computing participant scores...
                    </td>
                  </tr>
                ) : filteredIndividuals.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="px-6 py-12 text-center text-slate-400">
                      No participants match your search.
                    </td>
                  </tr>
                ) : (
                  filteredIndividuals.map((ind) => (
                    <tr key={ind.user_id} className="hover:bg-[#293244]/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getRankBadge(ind.rank)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-bold text-slate-100 font-sans">
                          {ind.username}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-slate-300 font-medium">
                          {ind.team_name}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm font-bold text-[#eab308]">
                          {ind.total_points} <span className="text-[10px] font-normal text-slate-400">PTS</span>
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

    </div>
  );
}
