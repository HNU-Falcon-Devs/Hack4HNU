import React from 'react';

const rules = [
  {
    title: 'Play Fair',
    description: 'Compete with integrity. Cheating, exploiting the platform itself, or using unauthorized tools against the infrastructure results in disqualification.',
  },
  {
    title: 'No Flag Sharing',
    description: 'Flags, solutions, and hints must not be shared with other teams. Collaboration is only allowed between members of the same team.',
  },
  {
    title: 'No Attacks on Infrastructure',
    description: 'Do not attack the scoreboard, the CTF platform, other teams, or any server outside the scope of a challenge. Do not perform DoS or brute-force attacks.',
  },
  {
    title: 'Flag Format',
    description: 'Unless a challenge says otherwise, flags follow the official event format shown in the challenge description. Submit flags only through the platform.',
  },
  {
    title: 'No AI Use',
    description: "Do not use AI tools for hints, analysis, code, or challenge solutions. Anyone caught using AI may be suspended for 30 minutes or for another duration at the admins' discretion.",
  },
  {
    title: 'Scoring & Ties',
    description: 'Points are awarded per solved challenge. In case of a tie, the team that reached the score first ranks higher.',
  },
  {
    title: 'Report Issues',
    description: 'If you encounter a system error or cannot submit a flag, report it to an administrator immediately. Report bugs or unintended solutions instead of abusing them.',
  },
];

export default function RulesPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-3">
      {rules.map((rule, index) => (
        <section
          key={rule.title}
          className="grid grid-cols-[2rem_minmax(0,1fr)] sm:grid-cols-[2.5rem_minmax(0,1fr)] gap-2 sm:gap-3 rounded-xl border border-[#006633] bg-[#1c2330] px-4 py-4 sm:px-5"
        >
          <span className="font-mono text-lg sm:text-xl font-black text-white">
            {String(index + 1).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <h2 className="font-mono text-sm sm:text-base font-black uppercase tracking-wide text-white">
              {rule.title}
            </h2>
            <p className="mt-1.5 text-sm sm:text-base font-semibold leading-relaxed text-white">
              {rule.title === 'Flag Format' ? (
                <>
                  Unless a challenge says otherwise, flags follow the official event format{' '}
                  <code className="font-mono font-bold text-white">HNU{'{'}...{'}'}</code>
                  {' '}shown in the challenge description. Submit flags only through the platform.
                </>
              ) : rule.description}
            </p>
          </div>
        </section>
      ))}
    </div>
  );
}
