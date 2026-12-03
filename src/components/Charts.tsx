import { useState } from 'react';
import type { RoadmapDayTask, SkillGapItem } from '../types/career.ts';

interface ReadinessGaugeProps {
  score: number;
  breakdown: {
    technicalDepth: number;
    practicalBuild: number;
    marketAlignment: number;
  };
}

export function ReadinessGauge({ score, breakdown }: ReadinessGaugeProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90" role="img" aria-label={`Overall career readiness ${clamped}%`}>
          <defs>
            <linearGradient id="readinessGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#1E293B" strokeWidth="10" />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="url(#readinessGrad)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-3xl font-semibold text-white tabular-nums">{clamped}%</span>
          <span className="text-[11px] text-slate-400">Ready</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-3">
        <BreakdownBar label="My Current Skills" value={breakdown.technicalDepth} accent="violet" />
        <BreakdownBar label="Projects & Practice" value={breakdown.practicalBuild} accent="cyan" />
        <BreakdownBar label="Job Readiness" value={breakdown.marketAlignment} accent="emerald" />
      </div>
    </div>
  );
}

function BreakdownBar({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent: 'violet' | 'cyan' | 'emerald';
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const barColor =
    accent === 'violet'
      ? 'bg-violet-500'
      : accent === 'cyan'
        ? 'bg-cyan-400'
        : 'bg-emerald-400';

  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono text-slate-200 tabular-nums">{clamped}/100</span>
      </div>
      <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
        <div
          className={`h-full rounded-full ${barColor} transition-all duration-300`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function SkillRadarChart({ skills }: { skills: SkillGapItem[] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const items = skills.slice(0, 7);
  const count = items.length;

  if (count < 3) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-slate-400">
        Fill in your profile to see your skill chart.
      </div>
    );
  }

  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 104;
  const rings = [25, 50, 75, 100];

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, value)) / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const currentPoints = items
    .map((item, idx) => {
      const p = getPoint(idx, item.currentLevel);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const requiredPoints = items
    .map((item, idx) => {
      const p = getPoint(idx, item.requiredLevel);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const activeItem = hoveredIndex !== null ? items[hoveredIndex] : null;

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[320px] h-auto" role="img" aria-label="Skill chart comparing your current skills with what your target career needs">
        {rings.map((ring) => {
          const pts = items
            .map((_, idx) => {
              const p = getPoint(idx, ring);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="#1E293B"
              strokeWidth="1"
            />
          );
        })}

        {items.map((item, idx) => {
          const outer = getPoint(idx, 100);
          const labelPt = getPoint(idx, 122);
          const shortName = item.skill.length > 15 ? `${item.skill.slice(0, 14)}…` : item.skill;
          return (
            <g key={item.skill}>
              <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#1E293B" strokeWidth="1" />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor={labelPt.x < cx - 10 ? 'end' : labelPt.x > cx + 10 ? 'start' : 'middle'}
                dominantBaseline="middle"
                className="fill-slate-400 text-[10px] font-medium"
              >
                {shortName}
              </text>
            </g>
          );
        })}

        {/* Required skill polygon */}
        <polygon
          points={requiredPoints}
          fill="rgba(34, 211, 238, 0.10)"
          stroke="#22D3EE"
          strokeWidth="1.75"
          strokeDasharray="4 3"
        />

        {/* Current skill polygon */}
        <polygon
          points={currentPoints}
          fill="rgba(139, 92, 246, 0.28)"
          stroke="#8B5CF6"
          strokeWidth="2"
        />

        {items.map((item, idx) => {
          const pCur = getPoint(idx, item.currentLevel);
          const pReq = getPoint(idx, item.requiredLevel);
          const isHovered = hoveredIndex === idx;
          return (
            <g
              key={item.skill}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              className="cursor-pointer"
            >
              <circle cx={pReq.x} cy={pReq.y} r={isHovered ? 5 : 3} fill="#22D3EE" />
              <circle cx={pCur.x} cy={pCur.y} r={isHovered ? 6 : 4} fill="#8B5CF6" stroke="#0B1120" strokeWidth="1.5" />
            </g>
          );
        })}
      </svg>

      <div className="w-full mt-2 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/80 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-sm bg-violet-500" />
            My Current Skills
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-sm border border-cyan-400 bg-cyan-400/20" />
            Skill Goal Needed
          </span>
        </div>
        {activeItem ? (
          <span className="font-mono text-cyan-300 tabular-nums">
            {activeItem.skill}: {activeItem.currentLevel}% now / {activeItem.requiredLevel}% goal
          </span>
        ) : (
          <span className="text-slate-500">Move mouse over dots to see scores</span>
        )}
      </div>
    </div>
  );
}

export function SkillComparisonBars({
  skills,
  selectedSkill,
  onSelectSkill,
}: {
  skills: SkillGapItem[];
  selectedSkill: string | null;
  onSelectSkill: (skill: string) => void;
}) {
  return (
    <div className="space-y-3">
      {skills.map((item) => {
        const gap = Math.max(0, item.requiredLevel - item.currentLevel);
        const isSelected = selectedSkill === item.skill;
        return (
          <button
            key={item.skill}
            type="button"
            onClick={() => onSelectSkill(item.skill)}
            className={`w-full text-left p-3 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              isSelected
                ? 'bg-slate-800/80 border-violet-500/70'
                : 'bg-[#0B1120]/70 border-slate-800/80 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-100 truncate">{item.skill}</div>
                <div className="text-xs text-slate-400">
                  {item.category} · {item.tier} level · {item.priority} priority
                </div>
              </div>
              <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                <span className="text-violet-300">{item.currentLevel}%</span>
                <span className="text-slate-500 mx-1">/</span>
                <span className="text-cyan-300">{item.requiredLevel}%</span>
                <div className="text-[11px] text-amber-300">Need +{gap} pts</div>
              </div>
            </div>

            <div className="relative h-2.5 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-cyan-500/20 border-r-2 border-cyan-400"
                style={{ width: `${Math.min(100, item.requiredLevel)}%` }}
              />
              <div
                className="relative h-full rounded-full bg-gradient-to-r from-violet-600 to-violet-400 transition-all duration-300"
                style={{ width: `${Math.min(100, item.currentLevel)}%` }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function WeeklyProgressChart({
  tasks,
  completedTaskIds,
}: {
  tasks: RoadmapDayTask[];
  completedTaskIds: string[];
}) {
  const weeks = [1, 2, 3, 4].map((weekNum) => {
    const weekTasks = tasks.filter((t) => t.week === weekNum);
    const done = weekTasks.filter((t) => completedTaskIds.includes(t.id)).length;
    const total = weekTasks.length || 1;
    const pct = Math.round((done / total) * 100);
    return { weekNum, done, total: weekTasks.length, pct };
  });

  return (
    <div className="grid grid-cols-4 gap-3 items-end pt-2">
      {weeks.map((w) => (
        <div key={w.weekNum} className="flex flex-col items-center gap-2">
          <div className="text-xs font-mono text-slate-300 tabular-nums">{w.pct}%</div>
          <div className="w-full h-28 bg-slate-900/90 border border-slate-800 rounded-md p-1 flex items-end">
            <div
              className="w-full rounded-sm bg-gradient-to-t from-violet-600 to-cyan-400 transition-all duration-300"
              style={{ height: `${Math.max(w.pct, 6)}%`, opacity: w.done === 0 ? 0.25 : 1 }}
            />
          </div>
          <div className="text-center">
            <div className="text-xs font-medium text-slate-200">Week {w.weekNum}</div>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              {w.done}/{w.total}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
