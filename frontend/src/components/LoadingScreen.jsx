import React from 'react';

export default function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-50 bg-[#181e29] flex items-center justify-center select-none">
      <div className="w-8 h-8 border-2 border-slate-700 border-t-[#10b981] rounded-full animate-spin" />
    </div>
  );
}
