import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { useCompetitionTimer } from '../hooks/useCompetitionTimer';

export default function Navbar({ user, onLogout, activeTab, setActiveTab, dbConnected }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [unreadAnnouncements, setUnreadAnnouncements] = useState(0);
  const [newAnnouncement, setNewAnnouncement] = useState(null);
  const seenAnnouncementIds = useRef(null);
  const announcementToastTimeout = useRef(null);
  const announcementAudioContext = useRef(null);
  const isAdmin = user?.role === 'admin';
  const { formatted: timerFormatted, showTimer } = useCompetitionTimer(25200);

  const teamDisplay = user?.team_name || (isAdmin ? 'Administrator' : 'Team Alpha');

  // Check unread announcements periodically
  useEffect(() => {
    checkUnread();
    const interval = setInterval(checkUnread, 8000);
    return () => clearInterval(interval);
  }, [activeTab]);

  useEffect(() => () => clearTimeout(announcementToastTimeout.current), []);

  useEffect(() => {
    if (isAdmin) return undefined;

    const unlockAudio = () => {
      const AudioContextType = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextType) return;

      try {
        if (!announcementAudioContext.current || announcementAudioContext.current.state === 'closed') {
          announcementAudioContext.current = new AudioContextType();
        }
        if (announcementAudioContext.current.state === 'suspended') {
          announcementAudioContext.current.resume().catch((error) => {
            console.warn('Could not enable announcement audio.', error);
          });
        }
      } catch (error) {
        console.warn('Could not initialize announcement audio.', error);
      }
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio);

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      if (announcementAudioContext.current && announcementAudioContext.current.state !== 'closed') {
        announcementAudioContext.current.close().catch((error) => {
          console.warn('Could not close announcement audio.', error);
        });
      }
      announcementAudioContext.current = null;
    };
  }, [isAdmin]);

  const playAnnouncementSound = () => {
    const audioContext = announcementAudioContext.current;
    if (!audioContext || audioContext.state !== 'running') return;

    try {
      const now = audioContext.currentTime;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.025, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.19);
    } catch (error) {
      console.warn('Could not play announcement sound.', error);
    }
  };

  const checkUnread = async () => {
    try {
      const res = await api.getAnnouncements();
      if (res.status === 'success' && Array.isArray(res.announcements)) {
        const announcementIds = res.announcements.map(announcement => announcement.id);
        if (seenAnnouncementIds.current === null) {
          seenAnnouncementIds.current = new Set(announcementIds);
        } else {
          const newlyPublished = res.announcements.filter(
            announcement => !seenAnnouncementIds.current.has(announcement.id)
          );
          if (!isAdmin && newlyPublished.length > 0) {
            const announcement = newlyPublished[0];
            playAnnouncementSound();
            setNewAnnouncement(announcement);
            clearTimeout(announcementToastTimeout.current);
            announcementToastTimeout.current = setTimeout(() => {
              setNewAnnouncement(null);
            }, 10000);
          }
          newlyPublished.forEach(announcement => seenAnnouncementIds.current.add(announcement.id));
        }

        const readIds = JSON.parse(localStorage.getItem('hnu_read_announcements') || '[]');
        if (activeTab === 'announcements') {
          localStorage.setItem('hnu_read_announcements', JSON.stringify(announcementIds));
          setUnreadAnnouncements(0);
        } else {
          const unread = res.announcements.filter(a => !readIds.includes(a.id)).length;
          setUnreadAnnouncements(unread);
        }
      }
    } catch {}
  };

  const navBtn = (tab, label) => (
    <button
      key={tab}
      onClick={() => {
        if (tab === 'announcements') {
          setUnreadAnnouncements(0);
        }
        setActiveTab(tab);
      }}
      className={`px-4 h-16 text-sm font-semibold transition-all duration-300 ease-out border-b-2 whitespace-nowrap flex items-center space-x-1.5 ${
        activeTab === tab
          ? 'border-[#eab308] text-[#10b981] font-bold'
          : 'border-transparent text-slate-300 hover:text-[#eab308] hover:border-slate-500'
      }`}
    >
      <span>{label}</span>
      {tab === 'announcements' && unreadAnnouncements > 0 && (
        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#006633] text-white">
          {unreadAnnouncements > 9 ? '9+' : unreadAnnouncements}
        </span>
      )}
    </button>
  );

  // Participant navigation
  const participantTabs = [
    { tab: 'rules', label: 'Rules' },
    { tab: 'announcements', label: 'Announcement' },
    { tab: 'challenges', label: 'Challenges' },
    { tab: 'team', label: 'Team' },
    { tab: 'profile', label: 'Profile' },
    { tab: 'settings', label: 'Settings' },
  ];

  const adminTabs = [
    { tab: 'admin_dashboard', label: 'Dashboard' },
    { tab: 'admin_challenges', label: 'Challenges' },
    { tab: 'leaderboard', label: 'Scores' },
    { tab: 'announcements', label: 'Announcements' },
    { tab: 'admin_rules', label: 'Rules' },
    { tab: 'system_monitor', label: 'System' },
    { tab: 'accounts', label: 'Accounts' },
  ];

  const tabs = isAdmin ? adminTabs : participantTabs;

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-40 bg-[#1c2330]/55 backdrop-blur-md border-b border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.2)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* Logo + Navigation */}
          <div className="flex items-center space-x-6 overflow-x-auto">
            <div
              className="flex items-center cursor-pointer shrink-0"
              onClick={() => setActiveTab(isAdmin ? 'admin_dashboard' : 'challenges')}
            >
              <span className="font-mono font-black text-2xl tracking-tight hack4hnu-logo">
                Hack4HNU
              </span>
            </div>

            {/* Nav links */}
            <nav className="flex items-center h-full overflow-x-auto">
              {tabs.map(({ tab, label }) => navBtn(tab, label))}
            </nav>
          </div>

          {/* Account Menu + Optional Participant Timer */}
          <div className="flex items-center space-x-3 shrink-0 ml-3">
            {!isAdmin && showTimer && (
              <span className="font-mono text-xs font-bold tracking-wider text-white">
                {timerFormatted}
              </span>
            )}

            <div className="relative">
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center space-x-2 bg-[#222a38] hover:bg-[#2a3446] px-3.5 py-1.5 rounded-full border border-[#344054] transition text-slate-100"
              >
                <span className="text-xs font-bold text-slate-100">{user?.username}</span>
                <span className="text-slate-400 text-xs">▾</span>
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-[#222a38] border border-[#344054] rounded-xl shadow-xl py-1 z-50">
                  <div className="px-4 py-2 border-b border-[#344054]">
                    <p className="text-[11px] text-slate-400">Signed in as</p>
                    <p className="text-sm font-bold text-slate-100 truncate">{user?.username}</p>
                    <p className="text-xs text-[#10b981] font-mono font-medium truncate mt-0.5">
                      {isAdmin ? 'Administrator' : `Team: ${teamDisplay}`}
                    </p>
                    <span className="inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/60 border border-[#10b981]/40 font-mono text-[#10b981] font-bold uppercase">
                      {user?.role}
                    </span>
                  </div>
                  {!isAdmin && (
                    <>
                      <button
                        onClick={() => { setDropdownOpen(false); setActiveTab('profile'); }}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-[#2a3446] transition"
                      >
                        Profile &amp; Statistics
                      </button>
                      <button
                        onClick={() => { setDropdownOpen(false); setActiveTab('settings'); }}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-[#2a3446] transition"
                      >
                        Settings
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => { setDropdownOpen(false); onLogout(); }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-950/50 flex items-center space-x-2 transition border-t border-[#344054]"
                  >
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
        <div className="h-px w-full bg-white/10 blur-[1px]" />
      </header>
      {newAnnouncement && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex w-72 max-w-[calc(100vw-2rem)] items-start gap-2 rounded-lg border border-emerald-700 bg-emerald-950 px-3 py-2.5 text-left shadow-[0_6px_20px_rgba(16,185,129,0.2)]"
        >
          <button
            type="button"
            onClick={() => {
              clearTimeout(announcementToastTimeout.current);
              setNewAnnouncement(null);
              setActiveTab('announcements');
            }}
            className="min-w-0 flex-1 text-left"
          >
            <span className="block font-mono text-[9px] font-bold uppercase tracking-widest text-emerald-300">
              New announcement
            </span>
            <span className="mt-0.5 block truncate text-xs font-bold text-slate-100">
              {newAnnouncement.title}
            </span>
            <span className="mt-0.5 block max-h-8 overflow-hidden text-[11px] leading-4 text-emerald-100">
              {newAnnouncement.content}
            </span>
          </button>
          <button
            type="button"
            aria-label="Dismiss announcement notification"
            onClick={() => {
              clearTimeout(announcementToastTimeout.current);
              setNewAnnouncement(null);
            }}
            className="shrink-0 rounded px-1 text-base leading-none text-emerald-300 hover:bg-emerald-900 hover:text-white"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}
