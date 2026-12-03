import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Compass,
  FolderGit2,
  GraduationCap,
  Loader2,
  Menu,
  RotateCcw,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { BuildShowcaseBlock } from './components/BuildShowcaseBlock.tsx';
import { CareerAgentBlock } from './components/CareerAgentBlock.tsx';
import { DiscoveryAssessment } from './components/DiscoveryAssessment.tsx';
import { LearnUpskillBlock } from './components/LearnUpskillBlock.tsx';
import { OverviewHub } from './components/OverviewHub.tsx';
import {
  askCareerAgent,
  CareerApiError,
  checkApiHealth,
  recomputeNextBestMove,
  runCareerAnalysis,
} from './services/careerApi.ts';
import type {
  AgentMessage,
  CareerOSWorkspaceState,
  ProjectStatus,
  StudentProfile,
  WorkspaceTab,
} from './types/career.ts';
import {
  loadWorkspaceState,
  resetToSampleJourney,
  saveWorkspaceState,
} from './utils/storage.ts';

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; helperTag: string; icon: typeof Compass }> = [
  { id: 'overview', label: 'My Career Dashboard', helperTag: 'Home', icon: Compass },
  { id: 'learn', label: 'My 30-Day Learning Plan', helperTag: 'Skills & Plan', icon: GraduationCap },
  { id: 'build', label: 'My Projects', helperTag: 'Build', icon: FolderGit2 },
  { id: 'agent', label: 'My AI Career Guide', helperTag: 'AI Chat', icon: Bot },
  { id: 'profile', label: 'Start Assessment', helperTag: 'About You', icon: UserCheck },
];

export default function App() {
  const [workspace, setWorkspace] = useState<CareerOSWorkspaceState>(() => loadWorkspaceState());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isUpdatingNextMove, setIsUpdatingNextMove] = useState(false);
  const [isAgentThinking, setIsAgentThinking] = useState(false);

  const [globalError, setGlobalError] = useState<string | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);

  const nextMoveNeedsRefresh = Boolean(workspace.pendingPlanRefresh);

  useEffect(() => {
    saveWorkspaceState(workspace);
  }, [workspace]);

  useEffect(() => {
    checkApiHealth()
      .then((res) => setGeminiConfigured(res.geminiConfigured))
      .catch(() => setGeminiConfigured(null));
  }, []);

  const handleRunFullAnalysis = async (profileToAnalyze: StudentProfile) => {
    setIsAnalyzing(true);
    setGlobalError(null);
    try {
      const analysis = await runCareerAnalysis(profileToAnalyze);
      const initialStatuses: Record<string, ProjectStatus> = {};
      for (const proj of analysis.projects) {
        initialStatuses[proj.id] = 'Not Started';
      }

      const introMsg: AgentMessage = {
        id: `agent-init-${Date.now()}`,
        role: 'assistant',
        content: `Hi **${profileToAnalyze.name}**! I just created your personal career plan for **${profileToAnalyze.preferredCareer}**.\n\nRight now, your readiness score is **${analysis.readinessScore}/100**, and the top skill to learn first is **${analysis.skillGaps[0]?.skill || 'your main skill'}**. You can ask me anything about your 30-day plan or your 3 projects anytime!`,
        timestamp: new Date().toISOString(),
        source: 'gemini',
      };

      setWorkspace({
        profile: profileToAnalyze,
        analysis,
        completedTaskIds: [],
        projectStatuses: initialStatuses,
        agentMessages: [introMsg],
        pendingPlanRefresh: false,
        lastUpdatedAt: new Date().toISOString(),
      });
      setActiveTab('overview');
    } catch (err) {
      const message =
        err instanceof CareerApiError
          ? err.message
          : 'Could not create your career plan right now. Please try again.';
      setGlobalError(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleToggleTask = (taskId: string) => {
    setWorkspace((prev) => {
      const exists = prev.completedTaskIds.includes(taskId);
      const completedTaskIds = exists
        ? prev.completedTaskIds.filter((id) => id !== taskId)
        : [...prev.completedTaskIds, taskId];
      return {
        ...prev,
        completedTaskIds,
        pendingPlanRefresh: true,
        lastUpdatedAt: new Date().toISOString(),
      };
    });
  };

  const handleUpdateProjectStatus = (projectId: string, status: ProjectStatus) => {
    setWorkspace((prev) => ({
      ...prev,
      projectStatuses: {
        ...prev.projectStatuses,
        [projectId]: status,
      },
      pendingPlanRefresh: true,
      lastUpdatedAt: new Date().toISOString(),
    }));
  };

  const handleRecomputeNextMove = async () => {
    setIsUpdatingNextMove(true);
    setGlobalError(null);
    try {
      const doneCount = workspace.completedTaskIds.length;
      const shippedCount = Object.values(workspace.projectStatuses).filter(
        (s) => s === 'Shipped'
      ).length;

      const updated = await recomputeNextBestMove({
        profile: workspace.profile,
        analysis: workspace.analysis,
        completedTaskIds: workspace.completedTaskIds,
        projectStatuses: workspace.projectStatuses,
        triggerReason: `${doneCount}/${workspace.analysis.roadmapTasks.length} days done, ${shippedCount} projects finished`,
      });

      setWorkspace((prev) => {
        const updatedSkillGaps = prev.analysis.skillGaps.map((gap) => {
          const match = updated.adjustedSkillLevels.find(
            (adj) => adj.skill.toLowerCase() === gap.skill.toLowerCase()
          );
          if (!match) return gap;
          return {
            ...gap,
            currentLevel: Math.max(0, Math.min(100, match.currentLevel)),
          };
        });

        return {
          ...prev,
          analysis: {
            ...prev.analysis,
            source: 'gemini',
            generatedAt: updated.generatedAt,
            readinessScore: Math.max(0, Math.min(100, updated.updatedReadinessScore)),
            readinessBreakdown: updated.updatedBreakdown,
            skillGaps: updatedSkillGaps,
            nextBestMove: updated.nextBestMove,
          },
          pendingPlanRefresh: false,
          lastUpdatedAt: updated.generatedAt,
        };
      });
    } catch (err) {
      const message =
        err instanceof CareerApiError
          ? err.message
          : 'Could not update your learning plan right now. Please try again.';
      setGlobalError(message);
    } finally {
      setIsUpdatingNextMove(false);
    }
  };

  const handleSendAgentQuestion = async (question: string) => {
    const userMsg: AgentMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };

    const historyBeforeQuestion = workspace.agentMessages;
    setWorkspace((prev) => ({
      ...prev,
      agentMessages: [...prev.agentMessages, userMsg],
      lastUpdatedAt: new Date().toISOString(),
    }));

    setIsAgentThinking(true);
    setAgentError(null);
    try {
      const res = await askCareerAgent({
        profile: workspace.profile,
        analysis: workspace.analysis,
        completedTaskIds: workspace.completedTaskIds,
        projectStatuses: workspace.projectStatuses,
        history: historyBeforeQuestion,
        question,
      });

      const assistantMsg: AgentMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: res.timestamp,
        source: res.source,
      };

      setWorkspace((prev) => ({
        ...prev,
        agentMessages: [...prev.agentMessages, assistantMsg],
        lastUpdatedAt: res.timestamp,
      }));
    } catch (err) {
      const message =
        err instanceof CareerApiError
          ? err.message
          : 'Could not reach My AI Career Guide right now. Please try again.';
      setAgentError(message);
    } finally {
      setIsAgentThinking(false);
    }
  };

  const handleResetDemo = () => {
    const fresh = resetToSampleJourney();
    setWorkspace(fresh);
    setGlobalError(null);
    setAgentError(null);
    setActiveTab('overview');
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const isSampleMode = workspace.analysis.source === 'sample';

  return (
    <div className="min-h-screen bg-[#070B16] text-slate-100 flex flex-col lg:flex-row">
      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#0B1120] border-r border-slate-800/80 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-white">
                Career<span className="text-cyan-400">OS</span>
              </span>
              <p className="text-[11px] text-slate-400 mt-0.5">
                From Career Confusion to Career Clarity
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    isActive
                      ? 'bg-violet-600/20 text-white border border-violet-500/40'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-300' : 'text-slate-500'}`} />
                    <span className="text-xs font-medium truncate whitespace-nowrap">{item.label}</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0">
                    {item.helperTag}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Active Student & Data Source Box */}
        <div className="p-5 border-t border-slate-800/80 space-y-3 bg-[#080D1B]/60">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white truncate">
                {workspace.profile.name}
              </span>
              <span className="font-mono text-xs text-cyan-300 tabular-nums shrink-0">
                {workspace.analysis.readinessScore}%
              </span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {workspace.profile.year} · {workspace.profile.branch}
            </div>
            <div className="text-[11px] text-violet-300 truncate">
              Goal: {workspace.profile.preferredCareer}
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-800/80 text-[11px] text-slate-400 space-y-2">
            <div>
              Current view:{' '}
              <span className={isSampleMode ? 'text-amber-300 font-medium' : 'text-emerald-300 font-medium'}>
                {isSampleMode ? 'Sample Student Demo' : 'Live Gemini AI Plan'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-[#0F1629] hover:bg-slate-800 text-[11px] font-medium text-slate-300 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Sample Student
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-[#070B16]/90 backdrop-blur border-b border-slate-800/80 px-5 sm:px-8 py-3.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-lg border border-slate-800 text-slate-300 hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">CareerOS</span>
              <span className="text-slate-600 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-white truncate">
                {activeNavMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'profile' ? (
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Start Assessment
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleRunFullAnalysis(workspace.profile)}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-xs font-semibold text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Creating Plan...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Find My Career
                  </>
                )}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* Missing API Key Advisory Banner */}
          {geminiConfigured === false && (
            <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 flex items-start gap-3 text-xs text-amber-100">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Gemini API key is not added yet.</span> You can explore
                the sample student right now. To generate a live plan or chat with My AI Career Guide,
                add <code className="font-mono text-amber-200">GEMINI_API_KEY</code> in{' '}
                <strong>Settings &gt; Secrets</strong>.
              </div>
            </div>
          )}

          {/* Friendly Error Banner */}
          {globalError && (
            <div
              role="alert"
              className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 flex items-start justify-between gap-3 text-xs text-rose-100"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{globalError}</span>
              </div>
              <button
                type="button"
                onClick={() => setGlobalError(null)}
                aria-label="Dismiss error"
                className="text-rose-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewHub
              workspace={workspace}
              isUpdatingNextMove={isUpdatingNextMove}
              nextMoveNeedsRefresh={nextMoveNeedsRefresh}
              onRecomputeNextMove={handleRecomputeNextMove}
              onNavigateTab={setActiveTab}
              onRunFullAnalysis={() => handleRunFullAnalysis(workspace.profile)}
              isAnalyzing={isAnalyzing}
            />
          )}

          {activeTab === 'learn' && (
            <LearnUpskillBlock
              workspace={workspace}
              onToggleTask={handleToggleTask}
              nextMoveNeedsRefresh={nextMoveNeedsRefresh}
              isUpdatingNextMove={isUpdatingNextMove}
              onRecomputeNextMove={handleRecomputeNextMove}
            />
          )}

          {activeTab === 'build' && (
            <BuildShowcaseBlock
              workspace={workspace}
              onUpdateProjectStatus={handleUpdateProjectStatus}
              nextMoveNeedsRefresh={nextMoveNeedsRefresh}
              isUpdatingNextMove={isUpdatingNextMove}
              onRecomputeNextMove={handleRecomputeNextMove}
            />
          )}

          {activeTab === 'agent' && (
            <CareerAgentBlock
              workspace={workspace}
              isThinking={isAgentThinking}
              errorMessage={agentError}
              onSendQuestion={handleSendAgentQuestion}
            />
          )}

          {activeTab === 'profile' && (
            <DiscoveryAssessment
              key={workspace.profile.id}
              initialProfile={workspace.profile}
              isSampleActive={isSampleMode}
              isAnalyzing={isAnalyzing}
              errorMessage={globalError}
              onRunAnalysis={handleRunFullAnalysis}
              onLoadSample={handleResetDemo}
              onCancel={() => setActiveTab('overview')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
