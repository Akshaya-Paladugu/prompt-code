import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  GitBranch,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { CareerOSWorkspaceState, ProjectStatus } from '../types/career.ts';

interface BuildShowcaseBlockProps {
  workspace: CareerOSWorkspaceState;
  onUpdateProjectStatus: (projectId: string, status: ProjectStatus) => void;
  nextMoveNeedsRefresh: boolean;
  isUpdatingNextMove: boolean;
  onRecomputeNextMove: () => Promise<void>;
}

const STATUS_OPTIONS: ProjectStatus[] = ['Not Started', 'In Progress', 'Shipped'];

export function BuildShowcaseBlock({
  workspace,
  onUpdateProjectStatus,
  nextMoveNeedsRefresh,
  isUpdatingNextMove,
  onRecomputeNextMove,
}: BuildShowcaseBlockProps) {
  const { analysis, projectStatuses, profile } = workspace;
  const [expandedId, setExpandedId] = useState<string>(analysis.projects[0]?.id || '');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyReadmeOutline = async (projectId: string) => {
    const project = analysis.projects.find((p) => p.id === projectId);
    if (!project) return;
    const text = `# ${project.title}\n\n${project.objective}\n\n## Tools Used\n${project.technologies
      .map((t) => `- ${t}`)
      .join('\n')}\n\n## What to Highlight\n${project.githubShowcaseGuide.readmeHighlights
      .map((h) => `- ${h}`)
      .join('\n')}\n\n## Demo Idea\n${project.githubShowcaseGuide.demoIdea}\n`;

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(projectId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-cyan-400 mb-1">
            Build &amp; Share on GitHub · 3 Doable Ideas
          </p>
          <h2 className="font-display text-2xl font-bold text-white">
            My Projects
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Real projects help you practice what you learn and stand out in interviews. Pick one project below, follow the steps, and change its status as you build.
          </p>
        </div>

        {nextMoveNeedsRefresh && (
          <button
            type="button"
            onClick={onRecomputeNextMove}
            disabled={isUpdatingNextMove}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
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
        )}
      </div>

      <div className="space-y-5">
        {analysis.projects.map((project, idx) => {
          const status = projectStatuses[project.id] || 'Not Started';
          const isExpanded = expandedId === project.id;

          return (
            <article
              key={project.id}
              className="bg-[#0F1629] border border-slate-800/90 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2 max-w-3xl">
                  <div className="text-xs text-slate-400">
                    Project 0{idx + 1} · {project.difficulty} Level ·{' '}
                    <span className="font-mono text-cyan-300 tabular-nums">
                      ~{project.estimatedHours} hrs total
                    </span>{' '}
                    · Teaches: {project.skillsClosed.join(', ')}
                  </div>
                  <h3 className="font-display text-lg font-bold text-white">{project.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{project.objective}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#080D1B] border border-slate-800">
                    {STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => onUpdateProjectStatus(project.id, opt)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          status === opt
                            ? opt === 'Shipped'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : opt === 'In Progress'
                                ? 'bg-violet-600 text-white'
                                : 'bg-slate-800 text-slate-200'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt === 'Shipped' ? 'Finished' : opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800/80 text-xs">
                <div className="text-slate-300">
                  <span className="text-slate-400">Tools you will use:</span>{' '}
                  {project.technologies.join(' · ')}
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? '' : project.id)}
                  className="inline-flex items-center gap-1.5 text-cyan-300 hover:text-cyan-200 font-medium whitespace-nowrap"
                >
                  {isExpanded ? (
                    <>
                      Hide Steps &amp; GitHub Tips
                      <ChevronUp className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      See Steps &amp; How to Share on GitHub
                      <ChevronDown className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>

              {isExpanded && (
                <div className="pt-5 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-6 space-y-3">
                    <h4 className="text-xs font-semibold text-violet-300">
                      How to Build This Step by Step
                    </h4>
                    <ol className="space-y-2.5">
                      {project.implementationSteps.map((step, sIdx) => (
                        <li key={step} className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                          <span className="font-mono text-cyan-400 shrink-0 mt-0.5">
                            0{sIdx + 1}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="lg:col-span-6 space-y-3 lg:pl-6 lg:border-l lg:border-slate-800/80">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                        <GitBranch className="w-3.5 h-3.5" />
                        How to Share on GitHub
                      </h4>
                      <button
                        type="button"
                        onClick={() => copyReadmeOutline(project.id)}
                        className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white transition-colors"
                      >
                        {copiedId === project.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            Copied README
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy README Template
                          </>
                        )}
                      </button>
                    </div>

                    <div className="text-xs space-y-2 text-slate-300">
                      <div>
                        <span className="text-slate-400">Suggested GitHub folder name:</span>{' '}
                        <code className="font-mono text-violet-300">
                          {project.githubShowcaseGuide.repoName}
                        </code>
                      </div>
                      <div>
                        <span className="text-slate-400 block mb-1">What to put in your README file:</span>
                        <ul className="list-disc pl-4 space-y-1 text-slate-300">
                          {project.githubShowcaseGuide.readmeHighlights.map((hl) => (
                            <li key={hl}>{hl}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <span className="text-slate-400">Easy demo idea for {profile.name}:</span>{' '}
                        {project.githubShowcaseGuide.demoIdea}
                      </div>
                      <div>
                        <span className="text-slate-400">Why companies like this project:</span>{' '}
                        <span className="text-cyan-200">{project.githubShowcaseGuide.recruiterHook}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
