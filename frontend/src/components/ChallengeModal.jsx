import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../services/api';

export default function ChallengeModal({ challenge, onClose, onSolveSuccess, onInstanceChange, isAdmin, user }) {
  const [flag, setFlag] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [launching, setLaunching] = useState(false);
  const [instance, setInstance] = useState(challenge?.active_instance || null);
  const [remainingSec, setRemainingSec] = useState(challenge?.active_instance?.remaining_seconds || 0);
  const [copiedIp, setCopiedIp] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  useEffect(() => {
    setInstance(challenge?.active_instance || null);
    setRemainingSec(challenge?.active_instance?.remaining_seconds || 0);
    setPhotoError(false);
    setFeedback(null);
    setFlag('');
  }, [challenge?.id]);

  useEffect(() => {
    if (!instance || remainingSec <= 0) return;
    const t = setInterval(() => {
      setRemainingSec(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [instance, remainingSec > 0]);

  if (!challenge) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!flag.trim()) return;

    setLoading(true);
    setFeedback(null);

    const res = await api.submitFlag(challenge.id, flag.trim());
    setLoading(false);

    if (res.status === 'success') {
      setFeedback({
        type: 'success',
        message: res.message || 'Challenge solved successfully!'
      });
      if (onSolveSuccess) {
        onSolveSuccess(challenge.id);
      }
    } else if (res.status === 'info') {
      setFeedback({
        type: 'info',
        message: res.message || 'Challenge already solved by your team.'
      });
      if (onSolveSuccess) {
        onSolveSuccess(challenge.id);
      }
    } else {
      setFeedback({
        type: 'error',
        message: res.message || 'Incorrect flag. Please analyze the materials and try again.'
      });
    }
  };

  const handleLaunchInstance = async () => {
    setLaunching(true);
    const res = await api.launchChallenge(challenge.id);
    setLaunching(false);
    if (res.status === 'success' && res.instance) {
      setInstance(res.instance);
      setRemainingSec(res.instance.remaining_seconds || 3600);
      if (onInstanceChange) onInstanceChange(challenge.id, res.instance);
    } else {
      setFeedback({ type: 'error', message: res.message || 'Failed to launch target instance.' });
    }
  };

  const handleStopInstance = async () => {
    setLaunching(true);
    await api.stopChallengeInstance(challenge.id);
    setLaunching(false);
    setInstance(null);
    setRemainingSec(0);
    if (onInstanceChange) onInstanceChange(challenge.id, null);
  };

  const handleCopyTarget = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIp(true);
      setTimeout(() => setCopiedIp(false), 2000);
    } catch {}
  };

  const formatDuration = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const descriptionSection = (
    <div className="bg-[#151b24] border border-[#344054] rounded-xl p-4">
      <h4 className="text-xs uppercase font-mono font-bold text-[#10b981] tracking-wider mb-2">Description</h4>
      <div className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed font-sans">
        {challenge.description}
      </div>
    </div>
  );

  const previewImage = challenge.has_photo && !photoError ? (
    <img
      src={api.getChallengeImageUrl(challenge.slug, challenge.image_path)}
      alt={challenge.title}
      onError={() => setPhotoError(true)}
      className={isAdmin
        ? 'rounded-lg max-h-80 w-auto mx-auto border border-[#344054] object-contain'
        : 'absolute inset-0 h-full w-full object-cover'}
    />
  ) : null;

  const adminPreviewSection = previewImage ? (
    <div className="bg-[#151b24] border border-[#344054] rounded-xl p-4 space-y-2">
      <h4 className="text-xs uppercase font-mono font-bold text-[#eab308] tracking-wider">
        Challenge Preview
      </h4>
      {previewImage}
    </div>
  ) : null;

  const participantPreviewSection = previewImage ? (
    <div className="relative h-64 sm:h-80 overflow-hidden rounded-xl border border-[#344054] bg-[#151b24]">
      {previewImage}
    </div>
  ) : null;

  return createPortal(
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="ios-modal-enter relative bg-[#222a38] border border-[#344054] rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-8">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#344054] bg-[#1c2330]">
          <div className="flex items-center space-x-2.5 flex-wrap gap-y-1">
            {isAdmin && (
              <>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border border-[#344054] bg-[#151b24] text-slate-200">
                  {challenge.category}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-medium border border-[#344054] bg-[#151b24] text-[#eab308]">
                  {challenge.difficulty}
                </span>
              </>
            )}
            {challenge.is_solved && (
              <span className="flex items-center space-x-1 text-xs text-[#10b981] bg-emerald-950/60 border border-[#10b981]/50 px-2.5 py-0.5 rounded-full font-mono font-bold">
                <span>{challenge.solved_by_teammate ? 'SOLVED BY TEAM' : 'SOLVED'}</span>
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-100 p-1 rounded-lg hover:bg-[#2a3446] transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">

          {/* Title & Points */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-slate-100 tracking-wide">{challenge.title}</h2>
              {challenge.author && (
                <p className="text-xs text-slate-400 font-mono mt-1">
                  Author: <span className="text-[#10b981] font-semibold">{challenge.author}</span>
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              <span className="text-3xl font-mono font-bold text-[#eab308]">{challenge.points}</span>
              <span className="text-xs text-slate-400 block uppercase font-mono">PTS</span>
            </div>
          </div>

          {/* Participant preview comes before the description; preserve admin ordering. */}
          {isAdmin ? descriptionSection : participantPreviewSection}
          {isAdmin ? adminPreviewSection : descriptionSection}

          {/* Launch Target IP / Instance Section (CTFd-style Launcher) */}
          {challenge.target_info && (
            <div className="bg-[#151b24] border border-[#344054] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs uppercase font-mono font-bold text-[#eab308] tracking-wider">
                  Target Instance
                </h4>
                {instance && (
                  <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-950/60 border border-[#10b981]/50 text-[#10b981]">
                    RUNNING • {formatDuration(remainingSec)}
                  </span>
                )}
              </div>

              {!instance ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-400 font-sans">
                    Start a dedicated target instance to reveal and connect to the challenge IP address.
                  </p>
                  <button
                    type="button"
                    onClick={handleLaunchInstance}
                    disabled={launching}
                    className="px-4 py-2.5 rounded-xl bg-[#006633] hover:bg-[#007a3d] border border-[#eab308]/70 text-white text-xs font-mono font-bold tracking-wider uppercase transition-all hover:shadow-[0_0_12px_rgba(16,185,129,0.5),0_0_20px_rgba(234,179,8,0.35)] shrink-0 disabled:opacity-50"
                  >
                    {launching ? 'Launching IP...' : 'Launch Instance'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#222a38] border border-[#344054] rounded-xl px-3.5 py-2.5">
                    <span className="font-mono text-sm font-bold text-[#10b981] select-all break-all">
                      {instance.target_address}
                    </span>
                    <div className="flex items-center space-x-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyTarget(instance.target_address)}
                        className="px-2.5 py-1 rounded-lg bg-[#151b24] hover:bg-[#2a3446] border border-[#344054] text-slate-200 text-xs font-mono transition-colors"
                      >
                        {copiedIp ? 'Copied!' : 'Copy IP'}
                      </button>
                      {instance.url && (
                        <a
                          href={instance.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-[#006633] hover:bg-[#007a3d] text-white text-xs font-mono font-bold transition-colors"
                        >
                          Open Target
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={handleStopInstance}
                        disabled={launching}
                        className="px-2.5 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-300 text-xs font-mono transition-colors"
                      >
                        Stop
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Downloadable Attachments */}
          {challenge.attachments && challenge.attachments.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs uppercase font-mono tracking-wider text-slate-400 font-bold">
                Downloadable Files ({challenge.attachments.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {challenge.attachments.map((file, idx) => (
                  <a
                    key={idx}
                    href={api.getDownloadUrl(file.id, challenge.slug, file.filename)}
                    download={file.filename}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#151b24] border border-[#344054] hover:border-[#eab308] hover:bg-[#1c2330] transition-colors group"
                  >
                    <div className="truncate">
                      <p className="text-xs font-mono font-medium text-slate-100 truncate">{file.filename}</p>
                      <p className="text-[10px] text-slate-400 font-mono">{formatFileSize(file.file_size)}</p>
                    </div>
                    <span className="text-xs text-[#10b981] font-mono font-semibold ml-2 group-hover:text-[#eab308]">
                      Download
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Administrator Flag Preview */}
          {isAdmin && challenge.correct_flag && (
            <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-3 text-xs font-mono">
              <span className="text-rose-300 font-bold uppercase">Admin Flag Key: </span>
              <span className="text-slate-100 select-all font-bold">{challenge.correct_flag}</span>
            </div>
          )}

          {/* Feedback Messages */}
          {feedback && (
            <div className={`p-3 rounded-xl border text-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-950/50 border-[#10b981]/50 text-[#10b981] font-medium'
                : feedback.type === 'info'
                ? 'bg-blue-950/50 border-blue-500/50 text-blue-200'
                : 'bg-rose-950/50 border-rose-500/50 text-rose-300'
            }`}>
              <div className="leading-snug">{feedback.message}</div>
            </div>
          )}

          {/* Flag Submission Form */}
          <form onSubmit={handleSubmit} className="space-y-3 pt-2">
            <label className="block text-xs uppercase font-mono tracking-wider text-slate-300 font-medium">
              Submit flag
            </label>
            <div className="flex items-center space-x-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={flag}
                  onChange={(e) => setFlag(e.target.value)}
                  placeholder="HNU{flag_is_Hidden}"
                  disabled={challenge.is_solved}
                  className="w-full bg-[#151b24] border border-[#344054] focus:border-[#10b981] rounded-xl px-4 py-2.5 text-sm font-mono text-slate-100 placeholder-slate-500 disabled:opacity-50 transition-colors focus:outline-none"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading || challenge.is_solved}
                className="bg-[#006633] hover:bg-[#007a3d] text-white px-5 py-2.5 rounded-xl text-sm font-bold tracking-wide transition-colors shadow-sm disabled:opacity-50"
              >
                {loading ? 'Checking...' : challenge.is_solved ? 'Solved' : 'Submit Flag'}
              </button>
            </div>
          </form>

        </div>

      </div>
    </div>,
    document.body
  );
}
