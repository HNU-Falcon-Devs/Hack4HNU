import React from 'react';

const CATEGORY_COLORS = [
  '#38bdf8', // sky
  '#06b6d4', // cyan
  '#4ade80', // green
  '#a3e635', // lime
  '#e11d48', // crimson
  '#eab308', // yellow
  '#a78bfa', // violet
  '#f97316', // orange
  '#ec4899', // pink
  '#14b8a6', // teal
  '#f59e0b', // amber
];

function formatPct(value, total) {
  if (!total) return '0%';
  const pct = (value / total) * 100;
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(2)}%`;
}

export default function TeamAnalyticsCharts({ charts, solvedChallenges = [] }) {
  const rawList = charts?.success_vs_failed || [];
  const successfulCount = Number(rawList.find(d => d.name === 'Successful')?.value ?? 0);
  const failedCount = Number(rawList.find(d => d.name === 'Failed')?.value ?? 0);
  const totalSubmissions = successfulCount + failedCount;

  const solvesWidth = totalSubmissions > 0 ? (successfulCount / totalSubmissions) * 100 : 0;
  const failsWidth = totalSubmissions > 0 ? (failedCount / totalSubmissions) * 100 : 0;

  // Group solved challenges by category for the right-hand CTFd category breakdown bar
  const categoryCounts = {};
  (solvedChallenges || []).forEach((ch) => {
    const cat = ch?.category || 'Miscellaneous';
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  });

  const categoryEntries = Object.entries(categoryCounts).map(([name, count], idx) => ({
    name,
    count,
    color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
  }));
  const totalCategorySolves = categoryEntries.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 py-2">

      {/* Left Bar: Solves vs Fails */}
      <div className="space-y-2.5">
        <div className="w-full h-3 rounded-full overflow-hidden flex bg-[#222a38] border border-[#344054]">
          {totalSubmissions > 0 ? (
            <>
              {successfulCount > 0 && (
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${solvesWidth}%`, backgroundColor: '#00d13f' }}
                  title={`Solves: ${successfulCount} (${formatPct(successfulCount, totalSubmissions)})`}
                />
              )}
              {failedCount > 0 && (
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${failsWidth}%`, backgroundColor: '#d91e04' }}
                  title={`Fails: ${failedCount} (${formatPct(failedCount, totalSubmissions)})`}
                />
              )}
            </>
          ) : (
            <div className="w-full h-full bg-[#222a38]" />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-sans text-slate-200 px-1">
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: '#00d13f' }} />
            <span>Solves ({formatPct(successfulCount, totalSubmissions)})</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: '#d91e04' }} />
            <span>Fails ({formatPct(failedCount, totalSubmissions)})</span>
          </div>
        </div>
      </div>

      {/* Right Bar: Category Breakdown */}
      <div className="space-y-2.5">
        <div className="w-full h-3 rounded-full overflow-hidden flex bg-[#222a38] border border-[#344054]">
          {totalCategorySolves > 0 ? (
            categoryEntries.map((item) => (
              <div
                key={item.name}
                className="h-full transition-all duration-300"
                style={{
                  width: `${(item.count / totalCategorySolves) * 100}%`,
                  backgroundColor: item.color
                }}
                title={`${item.name}: ${item.count} (${formatPct(item.count, totalCategorySolves)})`}
              />
            ))
          ) : (
            <div className="w-full h-full bg-[#222a38]" />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-sans text-slate-200 px-1">
          {totalCategorySolves > 0 ? (
            categoryEntries.map((item) => (
              <div key={item.name} className="flex items-center space-x-1.5">
                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: item.color }} />
                <span>
                  {item.name} ({formatPct(item.count, totalCategorySolves)})
                </span>
              </div>
            ))
          ) : (
            <span className="text-slate-400">No solved categories yet (0%)</span>
          )}
        </div>
      </div>

    </div>
  );
}
