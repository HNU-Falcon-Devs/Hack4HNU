import React from 'react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  PieChart, Pie, Cell, Legend
} from 'recharts';

export default function TeamAnalyticsCharts({ charts }) {
  const rawList = charts?.success_vs_failed || [];
  const successfulCount = Number(rawList.find(d => d.name === 'Successful')?.value ?? 0);
  const failedCount = Number(rawList.find(d => d.name === 'Failed')?.value ?? 0);
  const totalSubmissions = successfulCount + failedCount;

  const hasSubmissions = totalSubmissions > 0;
  const pieData = hasSubmissions
    ? [
      { name: 'Successful', value: successfulCount, fill: '#10b981' },
      { name: 'Failed', value: failedCount, fill: '#ef4444' }
    ]
    : [
      { name: 'No Attempts', value: 1, fill: '#334155' }
    ];

  const timeline = Array.isArray(charts?.submissions_over_time) ? charts.submissions_over_time : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

      {/* Chart 1: FLAG ACCURACY */}
      <div className="bg-[#222a38] border border-[#344054] rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[#344054]">
          <div>
            <h2 className="text-xs font-bold font-mono text-slate-100 uppercase tracking-wider flex items-center space-x-2">
              <span>FLAG ACCURACY (SUCCESSFUL VS FAILED)</span>
            </h2>
          </div>
        </div>

        <div className="h-64 relative flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={86}
                paddingAngle={hasSubmissions ? 4 : 0}
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.fill || (entry.name === 'Successful' ? '#10b981' : '#ef4444')}
                  />
                ))}
              </Pie>
              {hasSubmissions && (
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151b24',
                    borderColor: '#344054',
                    borderRadius: '0.75rem',
                    color: '#f1f5f9',
                    fontFamily: 'monospace',
                    fontSize: '12px'
                  }}
                />
              )}
              {hasSubmissions && (
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  iconType="circle"
                  wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace', color: '#94a3b8' }}
                />
              )}
            </PieChart>
          </ResponsiveContainer>

          {!hasSubmissions && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center p-4">
              <span className="text-xs font-mono font-bold text-slate-200">0 Submissions</span>
              <span className="text-[10px] text-slate-400 font-sans mt-0.5">Awaiting first flag attempt</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#344054] text-center font-mono">
          <div className="bg-[#151b24] p-2.5 rounded-xl border border-[#344054]">
            <span className="text-[10px] text-slate-400 uppercase block">Successful Solves</span>
            <span className="text-lg font-bold text-[#10b981]">
              {successfulCount}
            </span>
          </div>
          <div className="bg-[#151b24] p-2.5 rounded-xl border border-[#344054]">
            <span className="text-[10px] text-slate-400 uppercase block">Failed Submissions</span>
            <span className="text-lg font-bold text-rose-400">
              {failedCount}
            </span>
          </div>
        </div>
      </div>

      {/* Chart 2: SUBMISSION VOLUME TIMELINE */}
      <div className="bg-[#222a38] border border-[#344054] rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[#344054]">
          <div>
            <h2 className="text-xs font-bold font-mono text-slate-100 uppercase tracking-wider flex items-center space-x-2">
              <span>SUBMISSION VOLUME TIMELINE</span>
            </h2>
          </div>
        </div>

        <div className="h-64">
          {timeline.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorCorrect" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#eab308" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#eab308" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="hour_label"
                  stroke="#94a3b8"
                  fontSize={10}
                  fontFamily="monospace"
                  tickLine={false}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={10}
                  fontFamily="monospace"
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#151b24',
                    borderColor: '#344054',
                    borderRadius: '0.75rem',
                    color: '#f1f5f9',
                    fontFamily: 'monospace',
                    fontSize: '11px'
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Total Submissions"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorTotal)"
                />
                <Area
                  type="monotone"
                  dataKey="correct"
                  name="Correct Solves"
                  stroke="#eab308"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorCorrect)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-1.5 border border-dashed border-[#344054] rounded-xl bg-[#151b24]/60">
              <span className="text-xs font-mono font-bold text-slate-300">No Submission Activity Yet</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-xs font-mono text-slate-400 pt-2 border-t border-[#344054]">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
            <span>Total Attempts</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#eab308]" />
            <span>Correct Flags</span>
          </div>
        </div>
      </div>

    </div>
  );
}
