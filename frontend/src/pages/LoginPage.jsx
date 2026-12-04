import React, { useState } from 'react';
import { api } from '../services/api';

export default function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) return;

    setLoading(true);
    setError('');

    const res = await api.login(username.trim(), password);
    setLoading(false);

    if (res.status === 'success' && res.user) {
      onLoginSuccess(res.user);
    } else {
      setError(res.message || 'Authentication failed. Please verify your credentials.');
    }
  };

  return (
    <div className="min-h-screen bg-[#181e29] flex flex-col justify-center items-center px-4 sm:px-6 lg:px-8 selection:bg-emerald-500/30 selection:text-emerald-200 relative overflow-hidden">

      {/* Ambient Blurred Background Layer */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-32 -left-24 w-96 h-96 rounded-full bg-[#006633]/25 blur-3xl" />
        <div className="absolute bottom-0 right-0 w-96 h-96 rounded-full bg-[#eab308]/10 blur-3xl" />
      </div>

      <div className="max-w-md w-full space-y-6 relative z-10">

        {/* Header Branding */}
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-mono font-black tracking-tight hack4hnu-logo">
            Hack4HNU
          </h1>
          <p className="text-xs font-mono text-slate-400">
            Holy Name University Cybersecurity Platform
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-[#222a38]/80 backdrop-blur-lg border border-[#344054] rounded-2xl shadow-lg overflow-hidden">

          <div className="p-6 sm:p-8 space-y-5">
            <div className="pb-3 border-b border-[#344054] flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider">
                User Authentication
              </span>
              <span className="text-[11px] font-mono text-[#10b981] font-semibold">Authorized Access Only</span>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs font-mono">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">

              {/* Username Field */}
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-300 mb-1.5 font-bold">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your assigned username"
                  required
                  autoFocus
                  className="w-full bg-[#151b24] border border-[#344054] focus:border-[#10b981] focus:outline-none rounded-xl px-4 py-2.5 text-sm font-mono text-slate-100 placeholder-slate-500 transition"
                />
              </div>

              {/* Password Field */}
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-slate-300 mb-1.5 font-bold">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  className="w-full bg-[#151b24] border border-[#344054] focus:border-[#10b981] focus:outline-none rounded-xl px-4 py-2.5 text-sm font-mono text-slate-100 placeholder-slate-500 transition"
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 bg-[#006633] hover:bg-[#007a3d] text-white font-mono font-bold py-2.5 px-4 rounded-xl text-sm tracking-wider uppercase transition shadow-sm disabled:opacity-50 flex items-center justify-center space-x-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <span>Sign In</span>
                )}
              </button>

            </form>

          </div>
        </div>

      </div>

    </div>
  );
}
