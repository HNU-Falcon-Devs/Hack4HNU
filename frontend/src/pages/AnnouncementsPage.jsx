import React, { useEffect, useState } from 'react';
import { api } from '../services/api';

const CATEGORIES = ['Competition', 'Challenge Release', 'Rules & Reminders', 'Maintenance', 'Important Update'];

export default function AnnouncementsPage({ user, isAdmin }) {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Competition');
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const loadAnnouncements = async () => {
    setLoading(true);
    const res = await api.getAnnouncements();
    if (res.status === 'success' && res.announcements) {
      setAnnouncements(res.announcements);
      try {
        const allIds = res.announcements.map(a => a.id);
        localStorage.setItem('hnu_read_announcements', JSON.stringify(allIds));
      } catch { }
    }
    setLoading(false);
  };

  const openCreateModal = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setCategory('Competition');
    setIsPinned(false);
    setShowModal(true);
  };

  const openEditModal = (ann) => {
    setEditingId(ann.id);
    setTitle(ann.title || '');
    setContent(ann.content || '');
    setCategory(ann.category || 'Competition');
    setIsPinned(Boolean(Number(ann.is_pinned)));
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setSubmitting(true);
    const payload = {
      title: title.trim(),
      content: content.trim(),
      category,
      is_pinned: isPinned ? 1 : 0
    };

    const res = editingId
      ? await api.updateAnnouncement({ id: editingId, ...payload })
      : await api.createAnnouncement(payload);

    setSubmitting(false);

    if (res.status === 'success') {
      setEditingId(null);
      setTitle('');
      setContent('');
      setIsPinned(false);
      setShowModal(false);
      loadAnnouncements();
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this announcement?')) return;
    await api.deleteAnnouncement(id);
    loadAnnouncements();
  };

  const getCategoryColor = (cat) => {
    switch (cat) {
      case 'Competition': return 'bg-emerald-950/60 border-[#10b981]/50 text-[#10b981]';
      case 'Challenge Release': return 'bg-amber-950/50 border-amber-500/40 text-amber-300';
      case 'Rules & Reminders': return 'bg-blue-950/50 border-blue-500/40 text-blue-300';
      case 'Maintenance': return 'bg-rose-950/60 border-rose-500/50 text-rose-300';
      default: return 'bg-emerald-950/60 border-[#10b981]/50 text-[#10b981]';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">

      {/* Header */}
      <div className="bg-[#222a38]/80 backdrop-blur-md border border-[#344054] rounded-2xl p-6 sm:p-8 shadow-sm flex items-center justify-between relative overflow-hidden">
        <div className="space-y-1 pt-1">
          <h1 className="text-2xl font-black text-slate-100 tracking-tight">
            Notices &amp; Bulletins
          </h1>
        </div>

        {isAdmin && (
          <button
            onClick={openCreateModal}
            className="bg-[#006633] hover:bg-[#007a3d] text-white font-mono px-4 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2 transition-colors shadow-sm"
          >
            <span>Publish Broadcast</span>
          </button>
        )}
      </div>

      {/* Admin Publish / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#222a38] border border-[#344054] rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-100">
                {editingId ? 'Edit Announcement' : 'Publish Competition Notice'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-100 p-1 rounded-lg hover:bg-[#2a3446]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 font-sans text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Headline Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Challenge Hint Released"
                  required
                  className="w-full bg-[#151b24] border border-[#344054] rounded-xl p-2.5 text-slate-100 focus:border-[#10b981] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-[#151b24] border border-[#344054] rounded-xl p-2.5 text-slate-100 focus:border-[#10b981] focus:outline-none"
                >
                  {CATEGORIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Message Content</label>
                <textarea
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Detailed announcement content..."
                  required
                  className="w-full bg-[#151b24] border border-[#344054] rounded-xl p-2.5 text-slate-100 focus:border-[#10b981] focus:outline-none font-sans text-sm"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="pin"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="rounded bg-[#1c2330] border-[#344054] text-[#10b981] focus:ring-0"
                />
                <label htmlFor="pin" className="text-slate-300 cursor-pointer">Pin to top of announcements</label>
              </div>

              <div className="flex justify-end space-x-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-[#151b24] hover:bg-[#2a3446] text-slate-200 border border-[#344054] rounded-xl transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#006633] hover:bg-[#007a3d] text-white font-bold rounded-xl transition-colors shadow-sm disabled:opacity-50"
                >
                  {submitting
                    ? (editingId ? 'Saving...' : 'Broadcasting...')
                    : (editingId ? 'Save Changes' : 'Publish')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Announcements List */}
      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-12 text-slate-400 font-mono text-sm">
            Loading announcements...
          </div>
        ) : announcements.length === 0 ? (
          <div className="text-center py-12 bg-[#222a38]/80 border border-[#344054] rounded-2xl p-6 text-slate-400 font-mono text-sm shadow-sm">
            No announcements published yet.
          </div>
        ) : (
          announcements.map((ann) => {
            const pinned = Boolean(Number(ann.is_pinned));
            return (
              <div
                key={ann.id}
                className={`bg-[#222a38]/80 backdrop-blur-md border rounded-2xl p-5 shadow-sm space-y-3 transition-colors ${pinned
                  ? 'border-[#10b981]/60'
                  : 'border-[#344054] hover:border-[#10b981]/50'
                  }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono border font-bold ${getCategoryColor(ann.category)}`}>
                      {ann.category}
                    </span>
                    {pinned && (
                      <span className="text-[11px] font-mono text-[#eab308] font-bold">
                        PINNED
                      </span>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex items-center space-x-2 text-xs font-mono">
                      <button
                        onClick={() => openEditModal(ann)}
                        className="text-[#10b981] hover:text-[#eab308] px-2.5 py-0.5 bg-[#151b24] hover:bg-[#2a3446] border border-[#344054] rounded-lg transition-colors text-xs font-bold"
                        title="Edit Announcement"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(ann.id)}
                        className="text-rose-400 hover:text-rose-300 px-2.5 py-0.5 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/40 rounded-lg transition-colors text-xs font-bold"
                        title="Delete Announcement"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                <h2 className="text-base font-bold text-slate-100 tracking-wide break-words">{ann.title}</h2>
                <div className="text-sm text-slate-300 leading-relaxed font-sans whitespace-pre-line break-words">
                  {ann.content}
                </div>

                <div className="text-[11px] font-mono text-slate-400 pt-2 border-t border-[#344054]/60">
                  {ann.created_at}
                </div>
              </div>
            );
          })
        )}
      </div>

    </div>
  );
}
