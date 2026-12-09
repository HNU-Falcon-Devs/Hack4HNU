import { useEffect, useRef } from 'react';
import { api } from '../services/api';

const AI_SIGNATURES = [
  { name: 'ChatGPT (OpenAI)', patterns: ['chatgpt.com', 'chat.openai.com', 'openai.com', 'data-message-author-role', 'agent-turn', 'chatgpt'] },
  { name: 'Google Gemini', patterns: ['gemini.google.com', 'bard.google.com', 'model-response-text', 'bard-avatar', 'response-container-content'] },
  { name: 'DeepSeek', patterns: ['deepseek.com', 'chat.deepseek.com', 'ds-markdown', 'ds-message', 'deepseek'] },
  { name: 'Claude AI', patterns: ['claude.ai', 'anthropic.com', 'font-claude-message', 'claude'] },
  { name: 'Perplexity AI', patterns: ['perplexity.ai', 'perplexity'] },
  { name: 'Microsoft Copilot', patterns: ['copilot.microsoft.com', 'cib-serp-main'] },
  { name: 'Grok / Poe AI', patterns: ['grok.com', 'poe.com'] },
];

function matchAiSignature(textHtml = '', textPlain = '') {
  const combined = `${textHtml}\n${textPlain}`.toLowerCase();
  if (!combined.trim()) return null;

  for (const sig of AI_SIGNATURES) {
    for (const pat of sig.patterns) {
      if (combined.includes(pat)) {
        return sig.name;
      }
    }
  }
  return null;
}

export function useAiTabDetector(user) {
  const leftAtRef = useRef(null);
  const returnedAtRef = useRef(null);
  const lastReportRef = useRef({});

  const reportThrottled = (key, payload, cooldownMs = 5000) => {
    const now = Date.now();
    if (lastReportRef.current[key] && now - lastReportRef.current[key] < cooldownMs) {
      return;
    }
    lastReportRef.current[key] = now;

    // Silent reporting: participants are not notified; logged strictly for Admin System Overview & Security Logs
    void api.reportSecurityEvent(payload);
  };

  useEffect(() => {
    if (!user?.id || user?.role === 'admin') return undefined;

    // 1. Check document.referrer on load for AI tools
    if (document.referrer) {
      const refMatch = matchAiSignature('', document.referrer);
      if (refMatch) {
        reportThrottled('referrer', {
          event_type: 'AI_TAB_DETECTED',
          threat_level: 'Critical',
          detection_reason: `Navigation referrer detected from AI tool: ${refMatch} (${document.referrer})`,
        }, 60000);
      }
    }

    // 2. Detect tab switch / focus loss & return
    const handleVisibilityOrBlur = () => {
      if (document.hidden || !document.hasFocus()) {
        if (!leftAtRef.current) {
          leftAtRef.current = Date.now();
        }
      }
    };

    const handleReturn = () => {
      if (document.hidden) return;
      if (leftAtRef.current) {
        const awaySec = Math.round((Date.now() - leftAtRef.current) / 1000);
        leftAtRef.current = null;
        if (awaySec >= 2) {
          returnedAtRef.current = { at: Date.now(), awaySec };
          reportThrottled('tab_switch', {
            event_type: 'TAB_SWITCH_DETECTED',
            threat_level: awaySec >= 10 ? 'High' : 'Medium',
            detection_reason: `Participant left the CTF tab/window for ${awaySec}s (possible external AI tab lookup: ChatGPT/Gemini/DeepSeek).`,
          }, 10 * 60 * 1000);
        }
      }
    };

    // 3. Detect pasting from AI tabs (HTML clipboard metadata + tab-switch correlation)
    const handlePaste = (event) => {
      const clipboard = event.clipboardData || window.clipboardData;
      if (!clipboard) return;
      const html = clipboard.getData('text/html') || '';
      const plain = clipboard.getData('text/plain') || '';

      const aiMatch = matchAiSignature(html, plain);
      if (aiMatch) {
        reportThrottled('ai_paste', {
          event_type: 'AI_TAB_DETECTED',
          threat_level: 'Critical',
          detection_reason: `AI tab usage detected (${aiMatch}) via clipboard signature during competition.`,
        }, 4000);
        return;
      }

      // Check if pasted shortly after switching back from another tab
      const ret = returnedAtRef.current;
      if (ret && Date.now() - ret.at <= 15000 && plain.trim().length >= 8) {
        reportThrottled('tab_paste_corr', {
          event_type: 'AI_PASTE_DETECTED',
          threat_level: 'High',
          detection_reason: `External paste detected ${Math.round((Date.now() - ret.at) / 1000)}s after returning from another tab (away ${ret.awaySec}s).`,
        }, 6000);
      }
    };

    // 4. Detect AI browser extension DOM overlays
    const scanExtensions = () => {
      const selectors = [
        '[id*="chatgpt"]', '[class*="chatgpt"]',
        '[id*="deepseek"]', '[class*="deepseek"]',
        '[id*="gemini-"]', '[id*="monica-"]',
        '[id*="sider-"]', '[id*="merlin-"]'
      ];
      for (const sel of selectors) {
        if (document.querySelector(sel)) {
          reportThrottled('ai_ext_' + sel, {
            event_type: 'AI_TAB_DETECTED',
            threat_level: 'Critical',
            detection_reason: `AI assistant browser extension DOM detected on CTF page (${sel}).`,
          }, 30000);
          break;
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) handleVisibilityOrBlur();
      else handleReturn();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleVisibilityOrBlur);
    window.addEventListener('focus', handleReturn);
    document.addEventListener('paste', handlePaste, true);

    const extInterval = setInterval(scanExtensions, 10000);
    scanExtensions();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleVisibilityOrBlur);
      window.removeEventListener('focus', handleReturn);
      document.removeEventListener('paste', handlePaste, true);
      clearInterval(extInterval);
    };
  }, [user?.id, user?.role]);
}
