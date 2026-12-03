import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Compass,
  FolderGit2,
  GraduationCap,
  Layers,
  Loader2,
  RefreshCw,
  Target,
} from 'lucide-react';
import { ReadinessGauge, WeeklyProgressChart } from './Charts.tsx';
import type {
  CareerOSWorkspaceState,
  WorkspaceTab,
} from '../types/career.ts';

interface OverviewHubProps {
  workspace: CareerOSWorkspaceState;
  isUpdatingNextMove: boolean;
  nextMoveNeedsRefresh: boolean;
  onRecomputeNextMove: () => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onRunFullAnalysis: () => Promise<void>;
  isAnalyzing: boolean;
}

export function OverviewHub({
  workspace,
  isUpdatingNextMove,
  nextMoveNeedsRefresh,
  onRecomputeNextMove,
  onNavigateTab,
  onRunFullAnalysis,
  isAnalyzing,
}: OverviewHubProps) {
  const { profile, analysis, completedTaskIds, projectStatuses } = workspace;
  const totalTasks = analysis.roadmapTasks.length || 30;
  const completedCount = completedTaskIds.length;
  const completionPct = Math.round((completedCount / totalTasks) * 100);
  const completedMinutes = analysis.roadmapTasks
    .filter((t) => completedTaskIds.includes(t.id))
    .reduce((sum, t) => sum + t.estimatedMinutes, 0);
  const shippedProjects = Object.values(projectStatuses).filter((s) => s === 'Shipped').length;
  const inProgressProjects = Object.values(projectStatuses).filter((s) => s === 'In Progress').length;

  const move = analysis.nextBestMove;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section
        aria-labelledby="welcome-heading"
        className="rounded-xl border border-cyan-500/30 bg-[#0F1629] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
      >
        <div className="space-y-2 max-w-3xl">
          <h2 id="welcome-heading" className="font-display text-xl sm:text-2xl font-bold text-white">
            Welcome to CareerOS!
          </h2>
          <p className="text-sm text-slate-200 font-medium">
            Not sure which career to choose?
          </p>
          <p className="text-sm text-slate-300 leading-relaxed">
            Don&apos;t worry! CareerOS helps you discover suitable careers, understand which skills you need, learn new things and build projects. We will guide you step by step towards your career goals. Let&apos;s get started!
          </p>
          <div className="pt-1 text-xs text-slate-400">
            How it works: 1. Answer a few easy questions → 2. Check skills to learn → 3. Follow your 30-day plan → 4. Build projects &amp; ask your AI guide.
          </div>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('profile')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400 text-xs font-semibold text-white transition-all whitespace-nowrap"
          >
            Start My Career Journey
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('agent')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-[#080D1B] hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5 text-cyan-400" />
            Ask My AI Guide
          </button>
        </div>
      </section>

      {/* What Should I Do Next? (Primary Action Anchor) */}
      <section
        aria-labelledby="next-best-move-heading"
        className="rounded-xl border border-violet-500/40 bg-gradient-to-br from-[#121A34] via-[#0F1629] to-[#0B1325] p-6 sm:p-7"
      >
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300 font-medium">
              <Compass className="w-4 h-4 shrink-0" />
              <span>What Should I Do Next? · {move.actionType}</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-slate-400">{move.triggerContext}</span>
            </div>

            <h2
              id="next-best-move-heading"
              className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight"
            >
              {move.title}
            </h2>

            <p className="text-sm text-slate-300 leading-relaxed">{move.rationale}</p>

            <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">What to do right now</span>
                <span className="text-slate-100 font-medium">{move.concreteStep}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Why this helps you</span>
                <span className="text-cyan-300 font-medium">{move.expectedImpact}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Time needed &amp; boost</span>
                <span className="font-mono text-violet-300 tabular-nums">
                  {move.estimatedTime} · +{move.readinessGainEstimate} readiness pts
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab(move.targetTab)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              Start Learning
              <ArrowUpRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onRecomputeNextMove}
              disabled={isUpdatingNextMove}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                nextMoveNeedsRefresh
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                  : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:bg-slate-800'
              }`}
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
        </div>
      </section>

      {/* How Ready Am I? + My Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-[#0F1629] border border-slate-800/90 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                How Ready Am I?
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Shows how close {profile.name} ({profile.year} {profile.branch}) is to {profile.preferredCareer} jobs and internships.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-400 shrink-0">
              {analysis.source === 'sample' ? 'Sample Student' : 'Live Gemini AI'}
            </span>
          </div>

          <ReadinessGauge score={analysis.readinessScore} breakdown={analysis.readinessBreakdown} />

          <div className="pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-slate-300 leading-relaxed">
              {analysis.currentAbilitySummary}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('learn')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-[#080D1B] hover:bg-slate-800 text-xs font-medium text-cyan-300 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              Check My Skills
            </button>
          </div>
        </section>

        <section
          id="my-progress-card"
          className="lg:col-span-5 bg-[#0F1629] border border-slate-800/90 rounded-xl p-6 flex flex-col justify-between space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                My Progress
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Tracks your finished daily lessons and projects across all 4 weeks.
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-cyan-300 tabular-nums">
              {completionPct}%
            </span>
          </div>

          <WeeklyProgressChart tasks={analysis.roadmapTasks} completedTaskIds={completedTaskIds} />

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-800/80 text-center">
            <div>
              <div className="font-mono text-lg font-semibold text-white tabular-nums">
                {completedCount}/{totalTasks}
              </div>
              <div className="text-[11px] text-slate-400">Days Done</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold text-white tabular-nums">
                {(completedMinutes / 60).toFixed(1)}h
              </div>
              <div className="text-[11px] text-slate-400">Time Studied</div>
            </div>
            <div>
              <div className="font-mono text-lg font-semibold text-white tabular-nums">
                {shippedProjects} / {inProgressProjects}
              </div>
              <div className="text-[11px] text-slate-400">Done / Active Projects</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('learn')}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-700/80 bg-[#080D1B] hover:bg-slate-800/80 text-xs font-medium text-cyan-300 transition-colors"
          >
            Track My Progress
          </button>
        </section>
      </div>

      {/* Explore My Career + Skills to Focus On First */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-[#0F1629] border border-slate-800/90 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-violet-400" />
                <h3 className="font-display text-base font-semibold text-white">
                  Explore My Career
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Top 3 career paths picked for your branch, interests, and skills.
              </p>
            </div>
            {analysis.source === 'sample' && (
              <button
                type="button"
                onClick={onRunFullAnalysis}
                disabled={isAnalyzing}
                className="text-xs font-medium text-cyan-300 hover:text-cyan-200 transition-colors"
              >
                {isAnalyzing ? 'Finding Careers with AI...' : 'Find My Career with Live AI'}
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-800/80">
            {analysis.careerPaths.map((path, idx) => (
              <div key={path.title} className="py-4 first:pt-1 last:pb-1 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-400 mb-0.5">
                      Option 0{idx + 1} · {path.marketDemand} Job Demand
                    </div>
                    <h4 className="text-sm font-semibold text-white">{path.title}</h4>
                  </div>
                  <div className="font-mono text-sm font-semibold text-cyan-300 tabular-nums shrink-0">
                    {path.matchScore}% fit
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{path.whyItMatches}</p>
                <div className="text-xs text-slate-400">
                  <span className="text-slate-300 font-medium">Main topics:</span> {path.coreFocus} ·{' '}
                  <span className="text-slate-300 font-medium">Example roles:</span> {path.targetRoles.join(', ')}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 bg-[#0F1629] border border-slate-800/90 rounded-xl p-6 space-y-4">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <h3 className="font-display text-base font-semibold text-white">
                Skills I Need to Learn First
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Start with these 3 skills first so you make the fastest progress.
            </p>
          </div>

          <div className="divide-y divide-slate-800/80">
            {analysis.learningPriorities.map((item) => (
              <div key={item.rank} className="py-3.5 first:pt-1 last:pb-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">
                    0{item.rank}. {item.skill}
                  </span>
                  <span className="text-xs font-mono text-violet-300 shrink-0">
                    Goal: {item.targetTier}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{item.reason}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('learn')}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-slate-700/80 bg-[#080D1B] hover:bg-slate-800/80 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <GraduationCap className="w-4 h-4 text-violet-400" />
              Start Learning
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('build')}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-slate-700/80 bg-[#080D1B] hover:bg-slate-800/80 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <FolderGit2 className="w-4 h-4 text-cyan-400" />
              View My Projects
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
