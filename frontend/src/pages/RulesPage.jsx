import React, { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function RulesPage({ isAdmin = false }) {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [message, setMessage] = useState(null);

  useEffect(() => {
    loadRules();
  }, []);

  const loadRules = async () => {
    setLoading(true);
    const res = await api.getRules();
    if (res.status === 'success' && Array.isArray(res.rules)) {
      setRules(res.rules);
      setMessage(null);
      setLoading(false);
      return true;
    } else {
      setMessage({ type: 'error', text: res.message || 'Failed to load competition rules.' });
    }
    setLoading(false);
    return false;
  };

  const openCreateModal = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (rule) => {
    setEditingId(rule.id);
    setTitle(rule.title || '');
    setContent(rule.content || '');
    setFormError('');
    setShowModal(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!title.trim() || !content.trim()) {
      setFormError('Rule title and content are required.');
      return;
    }

    setSubmitting(true);
    const payload = { title: title.trim(), content: content.trim() };
    const res = editingId
      ? await api.updateRule({ id: editingId, ...payload })
      : await api.createRule(payload);
    setSubmitting(false);

    if (res.status !== 'success') {
      setFormError(res.message || 'Failed to save the rule.');
      return;
    }

    setShowModal(false);
    if (await loadRules()) {
      setMessage({ type: 'success', text: res.message || 'Rule saved successfully.' });
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this rule?')) return;

    const res = await api.deleteRule(id);
    if (res.status !== 'success') {
      setMessage({ type: 'error', text: res.message || 'Failed to delete the rule.' });
      return;
    }

    if (await loadRules()) {
      setMessage({ type: 'success', text: res.message || 'Rule deleted successfully.' });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {isAdmin && (
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-black text-slate-100">Manage Competition Rules</h1>
          <button
            type="button"
            onClick={openCreateModal}
            className="shrink-0 rounded-xl bg-[#006633] px-4 py-2.5 font-mono text-xs font-bold text-white"
          >
            Add Rule
          </button>
        </div>
      )}

      {message && (
        <div className={`rounded-xl border p-3 text-xs font-mono ${
          message.type === 'success'
            ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
            : 'border-rose-500/50 bg-rose-950/50 text-rose-300'
        }`}>
          {message.text}
        </div>
      )}

      {showModal && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-[#344054] bg-[#222a38] p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-100">
                {editingId ? 'Edit Rule' : 'Add Competition Rule'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close rule editor"
                className="rounded-lg p-1 text-slate-400 hover:bg-[#2a3446] hover:text-slate-100"
              >
                ×
              </button>
            </div>

            {formError && (
              <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 p-3 text-xs text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 font-mono text-xs">
              <div>
                <label htmlFor="rule-title" className="mb-1.5 block font-medium text-slate-300">
                  Rule Title
                </label>
                <input
                  id="rule-title"
                  type="text"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={255}
                  required
                  className="w-full rounded-xl border border-[#344054] bg-[#151b24] p-2.5 text-slate-100 focus:border-[#10b981] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="rule-content" className="mb-1.5 block font-medium text-slate-300">
                  Rule Details
                </label>
                <textarea
                  id="rule-content"
                  rows={5}
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  required
                  className="w-full rounded-xl border border-[#344054] bg-[#151b24] p-2.5 font-sans text-sm text-slate-100 focus:border-[#10b981] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-[#344054] bg-[#151b24] px-4 py-2 text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#006633] px-5 py-2 font-bold text-white disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Add Rule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center font-mono text-sm text-slate-400">
          Loading rules...
        </div>
      ) : rules.length === 0 ? (
        <div className="rounded-2xl border border-[#344054] bg-[#222a38]/80 p-6 py-12 text-center font-mono text-sm text-slate-400">
          No competition rules have been added.
        </div>
      ) : (
        <div className="space-y-3">
          {rules.map((rule, index) => (
            <section
              key={rule.id}
              className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2 rounded-xl border border-[#006633] bg-[#1c2330] px-4 py-4 sm:grid-cols-[2.5rem_minmax(0,1fr)] sm:gap-3 sm:px-5"
            >
              <span className="font-mono text-lg font-black text-white sm:text-xl">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="font-mono text-sm font-black uppercase tracking-wide text-white sm:text-base">
                    {rule.title}
                  </h2>
                  {isAdmin && (
                    <div className="flex shrink-0 gap-2 font-mono text-xs">
                      <button
                        type="button"
                        onClick={() => openEditModal(rule)}
                        className="rounded-lg border border-[#344054] bg-[#151b24] px-2.5 py-1 font-bold text-emerald-400"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(rule.id)}
                        className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-2.5 py-1 font-bold text-rose-300"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
                <p className="mt-1.5 whitespace-pre-line break-words text-sm font-semibold leading-relaxed text-white sm:text-base">
                  {rule.content.split(/(HNU\{\.\.\.\})/g).map((part, partIndex) => (
                    part === 'HNU{...}'
                      ? <code key={partIndex} className="font-mono font-bold">{part}</code>
                      : part
                  ))}
                </p>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
