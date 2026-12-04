import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import TeamAnalyticsCharts from '../components/TeamAnalyticsCharts';

export default function ProfilePage({ user }) {
  const [data, setData] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProfileData();
  }, []);

  const loadProfileData = async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      api.getLeaderboard(),
      api.getSubmissionHistory()
    ]);
    if (lbRes) setData(lbRes);
    if (histRes?.status === 'success' && Array.isArray(histRes.submissions)) {
      setHistory(histRes.submissions);
    }
    setLoading(false);
  };

  const team = data?.team;
  const members = team?.members || [];
  const myMember = members.find(m => m.username === user?.username) || {
    username: user?.username,
    points: 0,
    solves: 0
  };
  const solvedChallenges = team?.solved_challenges || [];
  const mySolves = solvedChallenges.filter(ch => ch.solved_by === user?.username);
  const categoryStats = data?.category_stats || [];

  const totalChallengesCount = categoryStats.reduce((sum, c) => sum + (c.total || 0), 0);
  const totalTeamSolved = team?.challenges_solved ?? solvedChallenges.length;
  const solvePercentage = totalChallengesCount > 0 ? Math.round((totalTeamSolved / totalChallengesCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* CTFd-style Profile Header */}
      <div className="bg-[#222a38] border border-[#344054] rounded-2xl p-6 sm:p-8 shadow-sm relative overflow-hidden">

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pt-1">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#10b981] font-bold">
                Participant Profile
              </span>
              {user?.team_name && (
                <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#151b24] border border-[#344054] text-[#eab308] font-bold">
                  {user.team_name}
                </span>
              )}
            </div>
            <h1 className="text-3xl font-black text-slate-100 tracking-tight font-mono">
              {user?.username}
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              Solve statistics, category progress, and flag submission record
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4 shrink-0">
            <div className="bg-[#151b24] border border-[#344054] rounded-xl px-4 py-3 text-center">
              <div className="text-[10px] font-mono uppercase text-slate-400">Your Points</div>
              <div className="text-xl sm:text-2xl font-black font-mono text-[#eab308] mt-0.5">
                {myMember.points ?? 0}
              </div>
            </div>
            <div className="bg-[#151b24] border border-[#344054] rounded-xl px-4 py-3 text-center">
              <div className="text-[10px] font-mono uppercase text-slate-400">Your Solves</div>
              <div className="text-xl sm:text-2xl font-black font-mono text-[#10b981] mt-0.5">
                {myMember.solves ?? mySolves.length}
              </div>
            </div>
            <div className="bg-[#151b24] border border-[#344054] rounded-xl px-4 py-3 text-center">
              <div className="text-[10px] font-mono uppercase text-slate-400">Team Progress</div>
              <div className="text-xl sm:text-2xl font-black font-mono text-slate-100 mt-0.5">
                {solvePercentage}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Solve Accuracy & Submission Timeline Charts */}
      <TeamAnalyticsCharts charts={data?.charts} />

      {/* Personal Solved Challenges Table */}
      <div className="bg-[#222a38] border border-[#344054] rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 py-4 bg-[#1c2330] border-b border-[#344054] flex items-center justify-between">
          <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-100">
            Solved Challenges ({mySolves.length} by you • {solvedChallenges.length} by team)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#151b24] text-slate-400 border-b border-[#344054] uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-6 py-3.5">Challenge</th>
                <th className="px-6 py-3.5">Category</th>
                <th className="px-6 py-3.5">Points</th>
                <th className="px-6 py-3.5">Solved By</th>
                <th className="px-6 py-3.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#344054]/60">
              {solvedChallenges.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-10 text-center text-slate-400">
                    No challenges solved yet. Go to Challenges to start solving!
                  </td>
                </tr>
              ) : (
                solvedChallenges.map((ch, idx) => (
                  <tr key={idx} className="hover:bg-[#293244]/50 transition-colors">
                    <td className="px-6 py-3.5 font-bold text-slate-100 font-sans text-sm">{ch.title}</td>
                    <td className="px-6 py-3.5">
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#151b24] border border-[#344054] text-slate-300 font-bold uppercase">
                        {ch.category}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 font-bold text-[#eab308]">+{ch.points} PTS</td>
                    <td className="px-6 py-3.5">
                      <span className={ch.solved_by === user?.username ? 'text-[#10b981] font-bold' : 'text-slate-300'}>
                        {ch.solved_by} {ch.solved_by === user?.username ? '(You)' : ''}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-slate-400 text-[11px]">{ch.solved_at}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Personal Flag Attempt History (when available from DB) */}
      {history.length > 0 && (
        <div className="bg-[#222a38] border border-[#344054] rounded-2xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 bg-[#1c2330] border-b border-[#344054]">
            <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-100">
              Your Recent Submissions ({history.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#151b24] text-slate-400 border-b border-[#344054] uppercase text-[11px]">
                <tr>
                  <th className="px-6 py-3">Challenge</th>
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#344054]/60">
                {history.slice(0, 15).map((sub) => (
                  <tr key={sub.id} className="hover:bg-[#293244]/50">
                    <td className="px-6 py-3 text-slate-100 font-semibold">{sub.challenge_title}</td>
                    <td className="px-6 py-3 text-slate-400">{sub.category}</td>
                    <td className="px-6 py-3">
                      <span className={sub.is_correct ? 'text-[#10b981] font-bold' : 'text-rose-400 font-bold'}>
                        {sub.is_correct ? `CORRECT (+${sub.points_awarded})` : 'INCORRECT'}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-slate-400 text-[11px]">{sub.submitted_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
