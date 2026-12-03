import { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Loader2,
  RefreshCw,
  Search,
  Square,
} from 'lucide-react';
import { SkillComparisonBars, SkillRadarChart } from './Charts.tsx';
import type { CareerOSWorkspaceState, SkillTier } from '../types/career.ts';

interface LearnUpskillBlockProps {
  workspace: CareerOSWorkspaceState;
  onToggleTask: (taskId: string) => void;
  nextMoveNeedsRefresh: boolean;
  isUpdatingNextMove: boolean;
  onRecomputeNextMove: () => Promise<void>;
}

export function LearnUpskillBlock({
  workspace,
  onToggleTask,
  nextMoveNeedsRefresh,
  isUpdatingNextMove,
  onRecomputeNextMove,
}: LearnUpskillBlockProps) {
  const { analysis, completedTaskIds, profile } = workspace;
  const [selectedSkillName, setSelectedSkillName] = useState<string>(
    analysis.skillGaps[0]?.skill || ''
  );
  const [activeWeek, setActiveWeek] = useState<number>(1);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [tierFilter, setTierFilter] = useState<'All' | SkillTier>('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setSelectedSkillName(analysis.skillGaps[0]?.skill || '');
  }, [analysis.generatedAt, analysis.skillGaps]);

  const filteredSkills = useMemo(() => {
    if (tierFilter === 'All') return analysis.skillGaps;
    return analysis.skillGaps.filter((g) => g.tier === tierFilter);
  }, [analysis.skillGaps, tierFilter]);

  const activeSkill =
    analysis.skillGaps.find((g) => g.skill === selectedSkillName) || analysis.skillGaps[0];

  const activeMilestone = analysis.weeklyMilestones.find((m) => m.week === activeWeek);

  const visibleTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return analysis.roadmapTasks.filter((task) => {
      if (!q && task.week !== activeWeek) return false;
      const isDone = completedTaskIds.includes(task.id);
      if (statusFilter === 'pending' && isDone) return false;
      if (statusFilter === 'completed' && !isDone) return false;
      if (q) {
        const hay = `${task.title} ${task.skillTargeted} ${task.practicalExercise}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [analysis.roadmapTasks, activeWeek, completedTaskIds, searchQuery, statusFilter]);

  const totalCompleted = completedTaskIds.length;
  const totalTasks = analysis.roadmapTasks.length || 30;

  return (
    <div className="space-y-8">
      {/* Progress Sync Banner */}
      {nextMoveNeedsRefresh && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-cyan-500/40 bg-cyan-500/10">
          <div className="text-sm text-cyan-100">
            <span className="font-semibold">Nice work! ({totalCompleted}/{totalTasks} days done).</span>{' '}
            Click &ldquo;Update My Learning Plan&rdquo; so CareerOS can refresh your readiness score and next step.
          </div>
          <button
            type="button"
            onClick={onRecomputeNextMove}
            disabled={isUpdatingNextMove}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {isUpdatingNextMove ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Updating Plan...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                Update My Learning Plan
              </>
            )}
          </button>
        </div>
      )}

      {/* Section 1: Skills I Need to Learn */}
      <section className="bg-[#0F1629] border border-slate-800/90 rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <p className="text-xs font-medium text-cyan-400 mb-1">
              Check My Skills · Compare Current vs. Needed
            </p>
            <h2 className="font-display text-xl font-bold text-white">
              Skills I Need to Learn
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              See which skills you already have and which ones you need for {profile.preferredCareer}. Tap any skill bar on the right to read why it matters.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#080D1B] border border-slate-800 self-start">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tierFilter === tier
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <SkillRadarChart skills={analysis.skillGaps} />

            {activeSkill && (
              <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">{activeSkill.skill}</h3>
                  <span className="font-mono text-xs text-amber-300 tabular-nums">
                    {activeSkill.tier} · {activeSkill.priority} Priority
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  <span className="text-slate-400 font-medium">Where you stand:</span>{' '}
                  {activeSkill.gapExplanation}
                </p>
                <p className="text-xs text-cyan-200/90 leading-relaxed">
                  <span className="text-cyan-400 font-medium">Why it helps your career:</span>{' '}
                  {activeSkill.careerImportance}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <SkillComparisonBars
              skills={filteredSkills}
              selectedSkill={activeSkill?.skill || null}
              onSelectSkill={setSelectedSkillName}
            />
            {filteredSkills.length === 0 && (
              <div className="py-10 text-center text-sm text-slate-400">
                No skills found in {tierFilter} level. Click &ldquo;All&rdquo; to see every skill.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: My 30-Day Learning Plan */}
      <section className="bg-[#0F1629] border border-slate-800/90 rounded-xl p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <p className="text-xs font-medium text-violet-400 mb-1">
              Step-by-Step Daily Practice · {totalCompleted} of {totalTasks} days finished
            </p>
            <h2 className="font-display text-xl font-bold text-white">
              My 30-Day Learning Plan
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Follow one small task each day ({profile.dailyHours} hrs/day). Tick the box when you finish a day to track your progress!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search daily lessons..."
                aria-label="Search 30-day learning plan"
                className="pl-8 pr-3 py-1.5 rounded-lg bg-[#080D1B] border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 w-48"
              />
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#080D1B] border border-slate-800">
              {(['all', 'pending', 'completed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded capitalize transition-colors ${
                    statusFilter === st
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {st === 'pending' ? 'To Do' : st === 'completed' ? 'Done' : 'All'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Week Selector Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[1, 2, 3, 4].map((wk) => {
            const wkTasks = analysis.roadmapTasks.filter((t) => t.week === wk);
            const wkDone = wkTasks.filter((t) => completedTaskIds.includes(t.id)).length;
            const milestone = analysis.weeklyMilestones.find((m) => m.week === wk);
            const isSelected = activeWeek === wk && !searchQuery.trim();
            return (
              <button
                key={wk}
                type="button"
                onClick={() => {
                  setActiveWeek(wk);
                  setSearchQuery('');
                }}
                className={`p-3 rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isSelected
                    ? 'bg-[#141D38] border-violet-500 text-white'
                    : 'bg-[#080D1B] border-slate-800/80 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-cyan-300">Week {wk}</span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {wkDone}/{wkTasks.length}
                  </span>
                </div>
                <div className="text-xs font-medium text-slate-200 line-clamp-1">
                  {milestone?.theme || `Week ${wk} Plan`}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Week Goal Summary */}
        {activeMilestone && !searchQuery.trim() && (
          <div className="p-4 rounded-lg bg-[#080D1B] border border-slate-800/90 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs text-slate-400">
                What you will learn in Week {activeMilestone.week}
              </div>
              <div className="text-sm font-medium text-slate-100">{activeMilestone.outcome}</div>
            </div>
            <div className="md:text-right shrink-0">
              <div className="text-xs text-slate-400">What you will finish</div>
              <div className="text-xs font-medium text-cyan-300">{activeMilestone.deliverable}</div>
            </div>
          </div>
        )}

        {/* Daily Task List */}
        <div className="divide-y divide-slate-800/80 border border-slate-800/80 rounded-lg bg-[#080D1B]">
          {visibleTasks.map((task) => {
            const done = completedTaskIds.includes(task.id);
            return (
              <div
                key={task.id}
                className={`p-4 flex items-start gap-3.5 transition-colors ${
                  done ? 'bg-emerald-950/10' : 'hover:bg-slate-900/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  aria-label={done ? `Mark Day ${task.day} as not done` : `Mark Day ${task.day} as done`}
                  className="mt-0.5 text-slate-400 hover:text-cyan-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
                >
                  {done ? (
                    <CheckSquare className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Square className="w-5 h-5" />
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4
                      className={`text-sm font-semibold ${
                        done ? 'text-slate-400 line-through' : 'text-white'
                      }`}
                    >
                      Day {task.day}: {task.title}
                    </h4>
                    <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                      {task.estimatedMinutes} min · {task.resourceType}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    <span className="text-slate-400 font-medium">Practice task:</span> {task.practicalExercise}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 pt-0.5">
                    <span className="text-violet-300">Skill: {task.skillTargeted}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-cyan-300/90">Study guide: {task.resourceTitle}</span>
                  </div>
                </div>
              </div>
            );
          })}

          {visibleTasks.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-400">
              No lessons match your search. Clear the search box or switch back to &ldquo;All&rdquo;.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
