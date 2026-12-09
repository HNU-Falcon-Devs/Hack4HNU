import React, { useState, useEffect } from 'react';
import { api } from './services/api';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import AdminDashboard from './pages/AdminDashboard';
import ChallengeExplorer from './pages/ChallengeExplorer';
import LeaderboardPage from './pages/LeaderboardPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import RulesPage from './pages/RulesPage';
import ChallengeManagementPage from './pages/ChallengeManagementPage';
import SystemMonitorPage from './pages/SystemMonitorPage';
import AccountsPage from './pages/AccountsPage';
import LoadingScreen from './components/LoadingScreen';
import SuspendedScreen from './components/SuspendedScreen';
import { useAiTabDetector } from './hooks/useAiTabDetector';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState('challenges');
  const [dbConnected, setDbConnected] = useState(false);

  useAiTabDetector(user);

  useEffect(() => {
    checkSession();
  }, []);

  // Poll participant session to reflect live admin suspensions / unsuspensions
  useEffect(() => {
    if (!user || user.role === 'admin') return;
    const poll = setInterval(async () => {
      const res = await api.me();
      if (res.status === 'authenticated' && res.user) {
        setUser(res.user);
      }
    }, 3000);
    return () => clearInterval(poll);
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (!user?.id) return undefined;
    let printScreenKeyIsDown = false;
    const handleScreenshotKey = (event) => {
      if (event.key !== 'PrintScreen' || event.repeat) return;

      if (event.type === 'keyup') {
        if (printScreenKeyIsDown) {
          printScreenKeyIsDown = false;
          return;
        }
      } else {
        printScreenKeyIsDown = true;
      }

      void api.reportScreenshotEvent();
    };
    window.addEventListener('keydown', handleScreenshotKey);
    window.addEventListener('keyup', handleScreenshotKey);
    return () => {
      window.removeEventListener('keydown', handleScreenshotKey);
      window.removeEventListener('keyup', handleScreenshotKey);
    };
  }, [user?.id]);

  const checkSession = async () => {
    setLoading(true);
    const res = await api.me();
    if (res.status === 'authenticated' && res.user) {
      setUser(res.user);
      setDbConnected(!!res.db_connected);
      setActiveTab(res.user.role === 'admin' ? 'admin_dashboard' : 'challenges');
    } else {
      setUser(null);
      setDbConnected(!!res.db_connected);
    }
    setLoading(false);
  };

  const handleLoginSuccess = (userData) => {
    setIsLoggingIn(true);
    setUser(userData);
    setActiveTab(userData.role === 'admin' ? 'admin_dashboard' : 'challenges');
    setTimeout(() => {
      setIsLoggingIn(false);
    }, 900);
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setActiveTab('challenges');
  };

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  if (isLoggingIn) {
    return <LoadingScreen />;
  }

  const isAdmin = user.role === 'admin';

  return (
    <div className="min-h-screen bg-[#181e29] text-slate-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200 relative overflow-x-hidden">

      {/* Ambient Blurred Background Layer */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-32 -left-24 w-96 h-96 rounded-full bg-[#006633]/20 blur-3xl" />
        <div className="absolute top-1/3 -right-24 w-96 h-96 rounded-full bg-[#eab308]/10 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 w-[28rem] h-[28rem] rounded-full bg-[#10b981]/15 blur-3xl" />
      </div>

      {/* Navbar */}
      <Navbar
        user={user}
        onLogout={handleLogout}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        dbConnected={dbConnected}
      />

      {/* Main content */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-6">
        <div key={activeTab} className="ios-page-enter">

        {/* ── Participant pages ── */}
        {!isAdmin && activeTab === 'rules' && (
          <RulesPage />
        )}

        {!isAdmin && activeTab === 'challenges' && (
          <ChallengeExplorer user={user} isAdmin={false} />
        )}

        {!isAdmin && activeTab === 'team' && (
          <LeaderboardPage currentUser={user} />
        )}

        {!isAdmin && activeTab === 'announcements' && (
          <AnnouncementsPage user={user} isAdmin={false} />
        )}

        {!isAdmin && activeTab === 'profile' && (
          <ProfilePage user={user} />
        )}

        {!isAdmin && activeTab === 'settings' && (
          <SettingsPage user={user} onLogout={handleLogout} />
        )}

        {/* Fallback for participants */}
        {!isAdmin && !['rules', 'challenges', 'team', 'announcements', 'profile', 'settings'].includes(activeTab) && (
          <ChallengeExplorer user={user} isAdmin={false} />
        )}

        {/* ── Admin pages ────────────────────────────────────────────────── */}
        {isAdmin && activeTab === 'admin_dashboard' && (
          <AdminDashboard />
        )}

        {isAdmin && activeTab === 'admin_challenges' && (
          <ChallengeManagementPage />
        )}

        {isAdmin && activeTab === 'leaderboard' && (
          <LeaderboardPage currentUser={user} />
        )}

        {isAdmin && activeTab === 'announcements' && (
          <AnnouncementsPage user={user} isAdmin={isAdmin} />
        )}

        {isAdmin && activeTab === 'admin_rules' && (
          <RulesPage isAdmin />
        )}

        {isAdmin && activeTab === 'system_monitor' && (
          <SystemMonitorPage />
        )}

        {isAdmin && activeTab === 'accounts' && (
          <AccountsPage />
        )}

        </div>
      </main>

      {/* Clean Footer: no border, only Powered by Falcon Devs */}
      <footer className="relative z-10 py-6 text-center text-xs text-slate-400 font-mono mt-auto">
        Powered by Falcon Devs
      </footer>

      {/* Participant Suspension Full-Screen Blur Overlay */}
      {!isAdmin && user?.is_suspended && (
        <SuspendedScreen
          initialRemainingSeconds={user.suspension_remaining}
          reason={user.suspension_reason}
          onCheckStatus={async () => {
            const res = await api.me();
            if (res.status === 'authenticated' && res.user) {
              setUser(res.user);
            }
          }}
        />
      )}

    </div>
  );
}
