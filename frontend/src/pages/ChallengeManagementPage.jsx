import React, { useEffect, useState } from 'react';
import { api } from '../services/api';

const CATEGORIES = [
  'Web',
  'Cryptography',
  'Reverse Engineering',
  'Binary Exploitation',
  'Forensics',
  'OSINT',
  'Network',
  'Steganography',
  'Hardware / IoT',
  'Mobile',
  'Sanity',
  'Bonus',
  'Pwn',
  'Miscellaneous'
];
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

const BLANK_CHALLENGE = {
  title: '', author: '', category: 'Web', difficulty: 'Easy', points: 100,
  correct_flag: '', description: '', target_info: '', is_enabled: true
};

export default function ChallengeManagementPage() {
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editChallenge, setEditChallenge] = useState(null);
  const [editFiles, setEditFiles] = useState([]);
  const [editPhoto, setEditPhoto] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newChallenge, setNewChallenge] = useState({ ...BLANK_CHALLENGE });
  const [createFiles, setCreateFiles] = useState([]);
  const [createPhoto, setCreatePhoto] = useState(null);
  const [creating, setCreating] = useState(false);
  const [showSolversModal, setShowSolversModal] = useState(null);
  const [solversList, setSolversList] = useState([]);
  const [solversLoading, setSolversLoading] = useState(false);
  const [revealFlags, setRevealFlags] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadChallenges();
  }, []);

  const loadChallenges = async () => {
    setLoading(true);
    const res = await api.getChallenges();
    if (res.status === 'success' && res.challenges) {
      setChallenges(res.challenges);
    }
    setLoading(false);
  };

  const handleToggle = async (id) => {
    await api.toggleChallenge(id);
    loadChallenges();
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editChallenge) return;

    setSaving(true);
    const res = await api.updateChallenge(editChallenge);
    if (res.status === 'success') {
      if (editFiles.length > 0) {
        const upRes = await api.uploadAttachment(editChallenge.id, editFiles);
        if (upRes.status !== 'success') {
          alert(upRes.message || 'Some attachments failed to upload');
        }
      }
      if (editPhoto) {
        const pRes = await api.uploadChallengePhoto(editChallenge.id, editPhoto);
        if (pRes.status !== 'success') {
          alert(pRes.message || 'Preview photo upload failed');
        }
      }
      setSaving(false);
      setEditChallenge(null);
      setEditFiles([]);
      setEditPhoto(null);
      loadChallenges();
    } else {
      setSaving(false);
      alert(res.message || 'Failed to update challenge');
    }
  };

  const handleDeleteExistingAttachment = async (att) => {
    if (!editChallenge) return;
    if (!confirm(`Remove attachment "${att.filename}"?`)) return;
    const res = await api.deleteAttachment(editChallenge.id, att.id, att.filename);
    if (res.status === 'success') {
      setEditChallenge(prev => ({
        ...prev,
        attachments: (prev.attachments || []).filter(a => a.filename !== att.filename)
      }));
      loadChallenges();
    } else {
      alert(res.message || 'Failed to delete attachment');
    }
  };

  const handleRemoveExistingPhoto = async () => {
    if (!editChallenge) return;
    const res = await api.removeChallengePhoto(editChallenge.id);
    if (res.status === 'success') {
      setEditChallenge(prev => ({ ...prev, has_photo: false, image_path: null }));
      loadChallenges();
    }
  };

  const openSolversModal = async (ch) => {
    setShowSolversModal(ch);
    setSolversLoading(true);
    const res = await api.getChallengeSolvers(ch.id);
    if (res.status === 'success' && res.solvers) {
      setSolversList(res.solvers);
    }
    setSolversLoading(false);
  };

  const handleCreateChallenge = async (e) => {
    e.preventDefault();
    setCreating(true);
    const res = await api.createChallenge(newChallenge);

    if (res.status === 'success' && res.id) {
      if (createFiles.length > 0) {
        const upRes = await api.uploadAttachment(res.id, createFiles);
        if (upRes.status !== 'success') {
          alert(upRes.message || 'Challenge created, but attachment upload failed.');
        }
      }
      if (createPhoto) {
        const pRes = await api.uploadChallengePhoto(res.id, createPhoto);
        if (pRes.status !== 'success') {
          alert(pRes.message || 'Challenge created, but preview photo upload failed.');
        }
      }
      setCreating(false);
      setNewChallenge({ ...BLANK_CHALLENGE });
      setCreateFiles([]);
      setCreatePhoto(null);
      setShowCreateModal(false);
      loadChallenges();
    } else {
      setCreating(false);
      alert(res.message || 'Failed to create challenge');
    }
  };

  const handleDeleteChallenge = async (id, title) => {
    if (!confirm(`Delete challenge "${title}"? This cannot be undone.`)) return;
    const res = await api.deleteChallenge(id);
    if (res.status === 'success') {
      loadChallenges();
    } else {
      alert(res.message || 'Failed to delete challenge');
    }
  };

  const toggleFlagReveal = (id) => {
    setRevealFlags(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const filtered = challenges.filter(c =>
    c.title.toLowerCase().includes(search.toLowerCase()) ||
    c.category.toLowerCase().includes(search.toLowerCase()) ||
    c.slug.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">

      {/* Header Banner */}
      <div className="bg-[#222a38] border border-[#344054] rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 relative overflow-hidden">

        <div className="flex items-center space-x-3 pt-1">
          <div>
            <h1 className="text-2xl font-black text-slate-100 tracking-tight font-mono">
              Challenges Management
            </h1>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={loadChallenges}
            disabled={loading}
            className="px-3.5 py-2 bg-[#151b24] hover:bg-[#2a3446] border border-[#344054] text-slate-200 rounded-xl text-xs font-mono transition-colors"
          >
            <span>Reload</span>
          </button>
          <button
            onClick={() => {
              setNewChallenge({ ...BLANK_CHALLENGE });
              setCreateFiles([]);
              setCreatePhoto(null);
              setShowCreateModal(true);
            }}
            className="px-4 py-2 bg-[#006633] hover:bg-[#007a3d] text-white rounded-xl text-xs font-mono font-bold transition-colors shadow-sm"
          >
            <span>Add Challenge</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-[#222a38] border border-[#344054] rounded-2xl p-4 shadow-sm flex items-center justify-between">
        <div className="relative w-full sm:w-96">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search challenges by title or category..."
            className="w-full bg-[#151b24] border border-[#344054] rounded-xl px-3 py-1.5 text-xs font-mono text-slate-100 placeholder-slate-500 focus:border-[#10b981] transition-colors focus:outline-none"
          />
        </div>
        <span className="text-xs text-slate-400 font-mono hidden sm:block">
          Total Challenges: {challenges.length}
        </span>
      </div>

      {/* Challenges Admin Table */}
      <div className="bg-[#222a38] border border-[#344054] rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#151b24] text-slate-400 border-b border-[#344054] uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-5 py-3.5">ID</th>
                <th className="px-5 py-3.5">Title</th>
                <th className="px-5 py-3.5">Author</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Difficulty</th>
                <th className="px-5 py-3.5">Points</th>
                <th className="px-5 py-3.5">Files / Photo</th>
                <th className="px-5 py-3.5">Configured Flag Key</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Solves</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#344054]/60">
              {loading ? (
                <tr>
                  <td colSpan="11" className="px-5 py-12 text-center text-slate-400">
                    Loading challenge configurations...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan="11" className="px-5 py-12 text-center text-slate-400">
                    No challenges matched your query.
                  </td>
                </tr>
              ) : (
                filtered.map((ch) => {
                  const isRevealed = revealFlags[ch.id];
                  return (
                    <tr key={ch.id} className="hover:bg-[#293244]/50 transition-colors">
                      <td className="px-5 py-3.5 text-slate-400 font-bold">#{ch.id}</td>
                      <td className="px-5 py-3.5 font-bold text-slate-100 whitespace-nowrap">{ch.title}</td>
                      <td className="px-5 py-3.5 text-slate-300 whitespace-nowrap">{ch.author || 'Hack4HNU'}</td>
                      <td className="px-5 py-3.5 text-[#10b981] font-bold whitespace-nowrap">{ch.category}</td>
                      <td className="px-5 py-3.5">
                        <span className="px-2 py-0.5 rounded text-[10px] bg-[#151b24] border border-[#344054] text-slate-300">
                          {ch.difficulty}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-bold text-[#eab308]">{ch.points}</td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-300">
                        <span>{(ch.attachments || []).length} file(s)</span>
                        {ch.has_photo && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-950/60 border border-[#10b981]/40 text-[#10b981] text-[10px]">
                            Photo
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-slate-200 select-all font-mono">
                            {isRevealed ? (ch.correct_flag || 'N/A') : '••••••••••••••••••••'}
                          </span>
                          <button
                            onClick={() => toggleFlagReveal(ch.id)}
                            className="text-slate-400 hover:text-[#eab308] p-0.5"
                            title={isRevealed ? 'Mask Flag' : 'Reveal Flag'}
                          >
                            {isRevealed ? 'Hide' : 'Show'}
                          </button>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <button
                          onClick={() => handleToggle(ch.id)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${ch.is_enabled
                            ? 'bg-emerald-950/60 border-[#10b981]/50 text-[#10b981]'
                            : 'bg-rose-950/60 border-rose-500/50 text-rose-300'
                            }`}
                        >
                          <span>{ch.is_enabled ? 'Active' : 'Disabled'}</span>
                        </button>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <button
                          onClick={() => openSolversModal(ch)}
                          className="text-[#10b981] hover:underline font-bold"
                        >
                          <span>{ch.solve_count || 0} solvers</span>
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => {
                              setEditChallenge({ ...ch });
                              setEditFiles([]);
                              setEditPhoto(null);
                            }}
                            className="px-2.5 py-1 bg-[#151b24] hover:bg-[#2a3446] border border-[#344054] text-slate-200 rounded text-[11px] font-bold transition-colors"
                          >
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => handleDeleteChallenge(ch.id, ch.title)}
                            className="px-2.5 py-1 bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-300 rounded text-[11px] font-bold transition-colors"
                          >
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Challenge Modal */}
      {editChallenge && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#222a38] border border-[#344054] rounded-2xl max-w-2xl w-full p-6 shadow-xl space-y-4 font-mono text-xs my-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#344054]">
              <h3 className="text-base font-bold text-slate-100 font-mono">
                Configure Challenge: {editChallenge.title}
              </h3>
              <button onClick={() => setEditChallenge(null)} className="text-slate-400 hover:text-slate-100">✕</button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Challenge Title</label>
                  <input
                    type="text"
                    value={editChallenge.title}
                    onChange={(e) => setEditChallenge({ ...editChallenge, title: e.target.value })}
                    required
                    className="w-full bg-[#151b24] border border-[#344054] rounded-lg p-2 text-slate-100 focus:border-[#10b981] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Category</label>
                  <select
                    value={editChallenge.category}
                    onChange={(e) => setEditChallenge({ ...editChallenge, category: e.target.value })}
                    className="w-full bg-[#151b24] border border-[#344054] rounded-lg p-2 text-slate-100 focus:border-[#10b981] focus:outline-none"
                  >
                    {CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Difficulty</label>
                  <select
                    value={editChallenge.difficulty}
                    onChange={(e) => setEditChallenge({ ...editChallenge, difficulty: e.target.value })}
                    className="w-full bg-[#151b24] border border-[#344054] rounded-lg p-2 text-slate-100 focus:border-[#10b981] focus:outline-none"
                  >
                    {DIFFICULTIES.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Point Value</label>
                  <input
                    type="number"
                    min="1"
                    max="5000"
                    value={editChallenge.points}
                    onChange={(e) => setEditChallenge({ ...editChallenge, points: parseInt(e.target.value) || 0 })}
                    required
                    className="w-full bg-[#151b24] border border-[#344054] rounded-lg p-2 text-slate-100 focus:border-[#10b981] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Author</label>
                <input
                  type="text"
                  value={editChallenge.author || ''}
                  onChange={(e) => setEditChallenge({ ...editChallenge, author: e.target.value })}
                  placeholder="e.g. Crispy / Falcon Devs"
                  className="w-full bg-[#151b24] border border-[#344054] rounded-lg p-2 text-slate-100 placeholder-slate-500 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              {/* Correct Flag Input */}
              <div className="bg-rose-950/40 p-3 rounded-lg border border-rose-500/40 space-y-1">
                <label className="block text-rose-300 font-bold uppercase tracking-wider">
                  Correct Flag Key (Format: HNU&#123;...&#125;)
                </label>
                <input
                  type="text"
                  value={editChallenge.correct_flag || ''}
                  onChange={(e) => setEditChallenge({ ...editChallenge, correct_flag: e.target.value })}
                  required
                  placeholder="HNU{your_secret_flag}"
                  className="w-full bg-[#151b24] border border-rose-500/40 rounded p-2 text-slate-100 font-bold select-all focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Launchable Target IP / Host:Port / URL (Enables Launch Button)
                </label>
                <input
                  type="text"
                  value={editChallenge.target_info || ''}
                  onChange={(e) => setEditChallenge({ ...editChallenge, target_info: e.target.value })}
                  placeholder="e.g. 172.16.105.9:3000 or http://192.168.1.50:8080"
                  className="w-full bg-[#151b24] border border-[#344054] rounded-lg p-2 text-slate-100 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Description &amp; Prompt Instructions</label>
                <textarea
                  rows={3}
                  value={editChallenge.description}
                  onChange={(e) => setEditChallenge({ ...editChallenge, description: e.target.value })}
                  required
                  className="w-full bg-[#151b24] border border-[#344054] rounded-lg p-2 text-slate-100 focus:border-[#10b981] focus:outline-none font-sans text-xs leading-relaxed"
                />
              </div>

              {/* Attachments Upload & Existing List */}
              <div className="bg-[#151b24] border border-[#344054] rounded-xl p-3 space-y-2">
                <label className="block text-[#10b981] font-bold uppercase tracking-wider text-[10px]">
                  Attachments (Files / .ZIP)
                </label>
                {(editChallenge.attachments || []).length > 0 && (
                  <div className="space-y-1.5">
                    {editChallenge.attachments.map((att, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-[#222a38] border border-[#344054] rounded-lg px-3 py-1.5">
                        <span className="text-slate-200 truncate">{att.filename}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteExistingAttachment(att)}
                          className="text-rose-400 hover:text-rose-300 font-bold ml-2"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <input
                  type="file"
                  multiple
                  onChange={(e) => setEditFiles(Array.from(e.target.files || []))}
                  className="w-full text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#006633] file:text-white file:font-bold hover:file:bg-[#007a3d]"
                />
                {editFiles.length > 0 && (
                  <p className="text-[11px] text-[#eab308]">
                    Selected {editFiles.length} file(s) to upload on save: {editFiles.map(f => f.name).join(', ')}
                  </p>
                )}
              </div>

              {/* Optional Preview Photo */}
              <div className="bg-[#151b24] border border-[#344054] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[#eab308] font-bold uppercase tracking-wider text-[10px]">
                    Challenge Photo Preview (Optional)
                  </label>
                  {editChallenge.has_photo && (
                    <button
                      type="button"
                      onClick={handleRemoveExistingPhoto}
                      className="text-rose-400 hover:underline text-[11px]"
                    >
                      Remove Existing Photo
                    </button>
                  )}
                </div>
                {editChallenge.has_photo && (
                  <img
                    src={api.getChallengeImageUrl(editChallenge.slug, editChallenge.image_path)}
                    alt="Current preview"
                    className="max-h-28 rounded border border-[#344054] object-contain"
                  />
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => setEditPhoto(e.target.files?.[0] || null)}
                  className="w-full text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#2a3446] file:text-slate-100 file:font-bold"
                />
                {editPhoto && (
                  <p className="text-[11px] text-[#10b981]">New photo selected: {editPhoto.name}</p>
                )}
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="enabledCheck"
                  checked={editChallenge.is_enabled}
                  onChange={(e) => setEditChallenge({ ...editChallenge, is_enabled: e.target.checked })}
                  className="rounded bg-[#151b24] border-[#344054] text-[#10b981] focus:ring-0"
                />
                <label htmlFor="enabledCheck" className="text-slate-300 cursor-pointer">
                  Challenge is active and visible to participants
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#344054]">
                <button
                  type="button"
                  onClick={() => setEditChallenge(null)}
                  className="px-4 py-2 bg-[#151b24] hover:bg-[#2a3446] text-slate-200 border border-[#344054] rounded-lg transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#006633] hover:bg-[#007a3d] text-white font-bold rounded-lg transition-colors shadow-sm disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Solvers Inspection Modal */}
      {showSolversModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#222a38] border border-[#344054] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-[#344054]">
              <h3 className="text-sm font-bold text-slate-100 font-mono">
                Solvers for: {showSolversModal.title}
              </h3>
              <button onClick={() => setShowSolversModal(null)} className="text-slate-400 hover:text-slate-100">✕</button>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2">
              {solversLoading ? (
                <div className="text-center py-6 text-slate-400">Loading solvers list...</div>
              ) : solversList.length === 0 ? (
                <div className="text-center py-6 text-slate-400">No participants have solved this challenge yet.</div>
              ) : (
                solversList.map((s, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 rounded bg-[#151b24] border border-[#344054]">
                    <div className="flex items-center space-x-2">
                      <span className="text-slate-400 font-bold">#{idx + 1}</span>
                      <span className="text-slate-100 font-bold">{s.username}</span>
                    </div>
                    <span className="text-slate-400 text-[10px]">{s.solved_at}</span>
                  </div>
                ))
              )}
            </div>

            <div className="text-right pt-2 border-t border-[#344054]">
              <button
                onClick={() => setShowSolversModal(null)}
                className="px-4 py-1.5 bg-[#151b24] hover:bg-[#2a3446] text-slate-200 border border-[#344054] rounded transition-colors font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Create Challenge Modal ══════════════════════════════════════════ */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#222a38] border border-[#344054] rounded-2xl max-w-2xl w-full p-6 shadow-xl space-y-4 font-mono text-xs my-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#344054]">
              <h3 className="text-base font-bold text-slate-100 font-mono">
                Add New Challenge
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-100">✕</button>
            </div>

            <form onSubmit={handleCreateChallenge} className="space-y-3">
              {/* Category selection */}
              <div className="bg-[#151b24] border border-[#344054] rounded-xl p-3 space-y-1">
                <label className="block text-[#10b981] font-bold uppercase tracking-wider text-[10px]">
                  Category (select first)
                </label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {CATEGORIES.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewChallenge({ ...newChallenge, category: c })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${newChallenge.category === c
                        ? 'bg-[#006633] border-[#eab308] text-white shadow-sm'
                        : 'bg-[#222a38] border-[#344054] text-slate-300 hover:border-[#10b981]'
                        }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Challenge Title</label>
                  <input type="text" value={newChallenge.title}
                    onChange={(e) => setNewChallenge({ ...newChallenge, title: e.target.value })}
                    required placeholder="e.g. SQL Injection 101"
                    className="w-full bg-[#151b24] border border-[#344054] rounded-xl p-2 text-slate-100 placeholder-slate-500 focus:border-[#10b981] focus:outline-none" />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Difficulty</label>
                  <select value={newChallenge.difficulty}
                    onChange={(e) => setNewChallenge({ ...newChallenge, difficulty: e.target.value })}
                    className="w-full bg-[#151b24] border border-[#344054] rounded-xl p-2 text-slate-100 focus:border-[#10b981] focus:outline-none">
                    {DIFFICULTIES.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Point Value</label>
                  <input type="number" min="1" max="5000" value={newChallenge.points}
                    onChange={(e) => setNewChallenge({ ...newChallenge, points: parseInt(e.target.value) || 100 })}
                    required
                    className="w-full bg-[#151b24] border border-[#344054] rounded-xl p-2 text-slate-100 focus:border-[#10b981] focus:outline-none" />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Author</label>
                  <input type="text" value={newChallenge.author}
                    onChange={(e) => setNewChallenge({ ...newChallenge, author: e.target.value })}
                    placeholder="e.g. Crispy / Falcon Devs"
                    className="w-full bg-[#151b24] border border-[#344054] rounded-xl p-2 text-slate-100 placeholder-slate-500 focus:border-[#10b981] focus:outline-none" />
                </div>
              </div>

              {/* Flag */}
              <div className="bg-rose-950/40 p-3 rounded-xl border border-rose-500/40 space-y-1">
                <label className="block text-rose-300 font-bold uppercase tracking-wider text-[10px]">
                  Correct Flag (Format: HNU&#123;...&#125;)
                </label>
                <input type="text" value={newChallenge.correct_flag}
                  onChange={(e) => setNewChallenge({ ...newChallenge, correct_flag: e.target.value })}
                  required placeholder="HNU{your_secret_flag}"
                  className="w-full bg-[#151b24] border border-rose-500/40 rounded-lg p-2 text-slate-100 font-bold placeholder-slate-500 focus:border-[#10b981] focus:outline-none" />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Launchable Target IP / URL / Connection Info (Optional)
                </label>
                <input type="text" value={newChallenge.target_info}
                  onChange={(e) => setNewChallenge({ ...newChallenge, target_info: e.target.value })}
                  placeholder="e.g. 172.16.105.9:3000"
                  className="w-full bg-[#151b24] border border-[#344054] rounded-xl p-2 text-slate-100 placeholder-slate-500 focus:border-[#10b981] focus:outline-none" />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Description &amp; Prompt</label>
                <textarea rows={3} value={newChallenge.description}
                  onChange={(e) => setNewChallenge({ ...newChallenge, description: e.target.value })}
                  required placeholder="Challenge description and instructions..."
                  className="w-full bg-[#151b24] border border-[#344054] rounded-xl p-2 text-slate-100 placeholder-slate-500 focus:border-[#10b981] focus:outline-none font-sans text-xs leading-relaxed" />
              </div>

              {/* Attachments Upload (Files & .ZIP) */}
              <div className="bg-[#151b24] border border-[#344054] rounded-xl p-3 space-y-1.5">
                <label className="block text-[#10b981] font-bold uppercase tracking-wider text-[10px]">
                  Upload Attachments (Files / .ZIP) — Optional
                </label>
                <input
                  type="file"
                  multiple
                  onChange={(e) => setCreateFiles(Array.from(e.target.files || []))}
                  className="w-full text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#006633] file:text-white file:font-bold hover:file:bg-[#007a3d]"
                />
                {createFiles.length > 0 && (
                  <p className="text-[11px] text-[#eab308]">
                    {createFiles.length} file(s) ready: {createFiles.map(f => f.name).join(', ')}
                  </p>
                )}
              </div>

              {/* Optional Photo Upload */}
              <div className="bg-[#151b24] border border-[#344054] rounded-xl p-3 space-y-1.5">
                <label className="block text-[#eab308] font-bold uppercase tracking-wider text-[10px]">
                  Upload Challenge Photo (Optional — shows participants what it looks like)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => setCreatePhoto(e.target.files?.[0] || null)}
                  className="w-full text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#2a3446] file:text-slate-100 file:font-bold"
                />
                {createPhoto && (
                  <div className="flex items-center justify-between text-[11px] text-[#10b981]">
                    <span>Selected photo: {createPhoto.name}</span>
                    <button type="button" onClick={() => setCreatePhoto(null)} className="text-rose-400 hover:underline">Clear</button>
                  </div>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <input type="checkbox" id="newEnabled" checked={newChallenge.is_enabled}
                  onChange={(e) => setNewChallenge({ ...newChallenge, is_enabled: e.target.checked })}
                  className="rounded bg-[#151b24] border-[#344054] text-[#10b981] focus:ring-0" />
                <label htmlFor="newEnabled" className="text-slate-300 cursor-pointer">Challenge is active and visible to participants immediately</label>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#344054]">
                <button type="button" onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-[#151b24] hover:bg-[#2a3446] text-slate-200 border border-[#344054] rounded-xl transition-colors font-medium">
                  Cancel
                </button>
                <button type="submit" disabled={creating}
                  className="px-5 py-2 bg-[#006633] hover:bg-[#007a3d] text-white font-bold rounded-xl transition-colors disabled:opacity-50 shadow-sm">
                  <span>{creating ? 'Creating...' : 'Create Challenge'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
