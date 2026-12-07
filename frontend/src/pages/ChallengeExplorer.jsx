import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import ChallengeModal from '../components/ChallengeModal';

const CATEGORIES = [
  { name: 'Web', label: 'WEB' },
  { name: 'Cryptography', label: 'CRYPTOGRAPHY' },
  { name: 'Reverse Engineering', label: 'REVERSE ENGINEERING' },
  { name: 'Binary Exploitation', label: 'BINARY EXPLOITATION' },
  { name: 'Forensics', label: 'FORENSICS' },
  { name: 'OSINT', label: 'OSINT' },
  { name: 'Network', label: 'NETWORK' },
  { name: 'Steganography', label: 'STEGANOGRAPHY' },
  { name: 'Hardware / IoT', label: 'HARDWARE / IOT' },
  { name: 'Mobile', label: 'MOBILE' },
  { name: 'Sanity', label: 'SANITY' },
  { name: 'Bonus', label: 'BONUS' },
  { name: 'Pwn', label: 'PWN' },
  { name: 'Miscellaneous', label: 'MISCELLANEOUS' },
];

export default function ChallengeExplorer({ user, isAdmin }) {
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeChallenge, setActiveChallenge] = useState(null);
  const audioCtxRef = useRef(null);

  useEffect(() => {
    loadChallenges();

    const unlockAudio = () => {
      if (isAdmin) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [isAdmin]);

  const playHoverClick = () => {
    if (isAdmin) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (ctx.state !== 'running') return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.018);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.024);
    } catch {
      // Ignore if audio context is unavailable
    }
  };

  const loadChallenges = async () => {
    setLoading(true);
    const res = await api.getChallenges({});
    if (res.status === 'success' && res.challenges) {
      setChallenges(res.challenges);
    }
    setLoading(false);
  };

  const handleSolveSuccess = (solvedId) => {
    setChallenges(prev => prev.map(ch => {
      if (ch.id === solvedId) {
        return {
          ...ch,
          is_solved: true,
          solve_count: (ch.solve_count || 0) + 1,
          solved_by_username: ch.solved_by_username || user?.username,
          solved_by_teammate: false
        };
      }
      return ch;
    }));
    if (activeChallenge && activeChallenge.id === solvedId) {
      setActiveChallenge(prev => ({ ...prev, is_solved: true }));
    }
  };

  const handleInstanceChange = (challengeId, instance) => {
    setChallenges(prev => prev.map(ch =>
      ch.id === challengeId ? { ...ch, active_instance: instance } : ch
    ));
    if (activeChallenge && activeChallenge.id === challengeId) {
      setActiveChallenge(prev => ({ ...prev, active_instance: instance }));
    }
  };

  // Build grouped categories including any custom ones
  const groupedCategories = CATEGORIES.map(cat => ({
    ...cat,
    challenges: challenges.filter(c => c.category?.toLowerCase() === cat.name.toLowerCase())
  })).filter(g => g.challenges.length > 0);

  const knownCatNames = CATEGORIES.map(c => c.name.toLowerCase());
  const customCategories = {};
  challenges.forEach(c => {
    const key = c.category?.trim() || 'Other';
    if (!knownCatNames.includes(key.toLowerCase())) {
      if (!customCategories[key]) customCategories[key] = [];
      customCategories[key].push(c);
    }
  });
  Object.entries(customCategories).forEach(([catName, list]) => {
    groupedCategories.push({
      name: catName,
      label: catName.toUpperCase(),
      challenges: list
    });
  });

  return (
    <div className="space-y-8">

      {loading ? (
        <div className="text-center py-24 text-slate-400 font-mono text-sm space-y-3">
          <div className="w-9 h-9 border-2 border-[#10b981] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="tracking-wide">Loading arena challenges...</p>
        </div>
      ) : groupedCategories.length === 0 ? (
        <div className="bg-[#222a38] border border-[#344054] rounded-2xl p-12 text-center text-slate-400 font-mono text-sm">
          No challenges available at this time.
        </div>
      ) : (
        groupedCategories.map((group) => (
          <section key={group.name} className="space-y-4">

            {/* Category Section Header */}
            <div className="pb-2.5 border-b border-[#344054]">
              <h2 className="text-lg sm:text-xl font-black font-mono tracking-wider uppercase text-slate-100">
                {group.label}
              </h2>
            </div>

            {/* CTFd Challenge Buttons Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {group.challenges.map((ch) => {
                const isSolved = ch.is_solved;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onMouseEnter={playHoverClick}
                    onClick={() => setActiveChallenge(ch)}
                    className={`w-full min-h-[112px] rounded-xl px-5 py-6 flex flex-col items-center justify-center text-center cursor-pointer ${
                      isSolved ? 'ctfd-challenge-btn-solved' : 'ctfd-challenge-btn'
                    }`}
                  >
                    <span className="text-base font-bold text-slate-100 leading-snug">
                      {ch.title}
                    </span>
                    <span className="mt-2 text-sm font-mono font-bold text-[#eab308]">
                      {ch.points}PTS
                    </span>
                  </button>
                );
              })}
            </div>

          </section>
        ))
      )}

      {/* Active Challenge Modal */}
      {activeChallenge && (
        <ChallengeModal
          challenge={activeChallenge}
          onClose={() => setActiveChallenge(null)}
          onSolveSuccess={handleSolveSuccess}
          onInstanceChange={handleInstanceChange}
          isAdmin={isAdmin}
          user={user}
        />
      )}

    </div>
  );
}
