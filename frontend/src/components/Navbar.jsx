import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useCompetitionTimer } from '../hooks/useCompetitionTimer';

export default function Navbar({ user, onLogout, activeTab, setActiveTab, dbConnected }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [unreadAnnouncements, setUnreadAnnouncements] = useState(0);
  const isAdmin = user?.role === 'admin';
  const { formatted: timerFormatted, showTimer } = useCompetitionTimer(25200);

  const teamDisplay = user?.team_name || (isAdmin ? 'Administrator' : 'Team Alpha');

  // Check unread announcements periodically
  useEffect(() => {
    checkUnread();
    const interval = setInterval(checkUnread, 8000);
    return () => clearInterval(interval);
  }, [activeTab]);

  const checkUnread = async () => {
    try {
      const res = await api.getAnnouncements();
      if (res.status === 'success' && Array.isArray(res.announcements)) {
        const readIds = JSON.parse(localStorage.getItem('hnu_read_announcements') || '[]');
        if (activeTab === 'announcements') {
          const allIds = res.announcements.map(a => a.id);
          localStorage.setItem('hnu_read_announcements', JSON.stringify(allIds));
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

  // CTFd-style participant navigation: Challenges, Team, Announcements, Profile, Settings
  const participantTabs = [
    { tab: 'challenges', label: 'Challenges' },
    { tab: 'team', label: 'Team' },
    { tab: 'announcements', label: 'Announcements' },
    { tab: 'profile', label: 'Profile' },
    { tab: 'settings', label: 'Settings' },
  ];

  const adminTabs = [
    { tab: 'admin_dashboard', label: 'Dashboard' },
    { tab: 'admin_challenges', label: 'Challenges' },
    { tab: 'leaderboard', label: 'Scores' },
    { tab: 'announcements', label: 'Announcements' },
    { tab: 'system_monitor', label: 'System' },
    { tab: 'accounts', label: 'Accounts' },
  ];

  const tabs = isAdmin ? adminTabs : participantTabs;

  return (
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
  );
}
