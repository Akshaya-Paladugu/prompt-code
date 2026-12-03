import { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Send, User } from 'lucide-react';
import type { AgentMessage, CareerOSWorkspaceState } from '../types/career.ts';

interface CareerAgentBlockProps {
  workspace: CareerOSWorkspaceState;
  isThinking: boolean;
  errorMessage: string | null;
  onSendQuestion: (question: string) => Promise<void>;
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-2 text-sm text-slate-200 leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;

        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="text-cyan-400 mt-1 text-xs">•</span>
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }

        if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
          return (
            <h4 key={i} className="font-display font-semibold text-white pt-1">
              {trimmed.replace(/^#{2,3}\s+/, '')}
            </h4>
          );
        }

        return <p key={i}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function CareerAgentBlock({
  workspace,
  isThinking,
  errorMessage,
  onSendQuestion,
}: CareerAgentBlockProps) {
  const { profile, analysis, completedTaskIds, projectStatuses, agentMessages } = workspace;
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [agentMessages.length, isThinking]);

  const shippedCount = Object.values(projectStatuses).filter((s) => s === 'Shipped').length;
  const topGap = [...analysis.skillGaps].sort(
    (a, b) => b.requiredLevel - b.currentLevel - (a.requiredLevel - a.currentLevel)
  )[0];

  const suggestedPrompts = [
    `What should I study this week with ${profile.dailyHours} hours a day?`,
    `How do I start learning ${topGap?.skill || 'my top missing skill'} from scratch?`,
    `Which of my 3 projects should I build first for ${profile.preferredCareer}?`,
    `Ask me 3 simple interview questions to test what I already know.`,
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || isThinking) return;
    setInput('');
    await onSendQuestion(q);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* What Your AI Guide Knows */}
      <aside className="lg:col-span-4 bg-[#0F1629] border border-slate-800/90 rounded-xl p-5 space-y-4">
        <div>
          <p className="text-xs font-medium text-cyan-400 mb-1">
            Personal Help · Powered by Gemini AI
          </p>
          <h2 className="font-display text-lg font-bold text-white">
            What Your Guide Knows About You
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Unlike a normal chatbot, this guide reads your profile, finished days, and projects so every answer fits you.
          </p>
        </div>

        <dl className="divide-y divide-slate-800/80 text-xs">
          <div className="py-2.5 flex justify-between gap-3">
            <dt className="text-slate-400">Student</dt>
            <dd className="text-slate-100 font-medium text-right">
              {profile.name} · {profile.year}
            </dd>
          </div>
          <div className="py-2.5 flex justify-between gap-3">
            <dt className="text-slate-400">Career Goal</dt>
            <dd className="text-cyan-300 font-medium text-right">{profile.preferredCareer}</dd>
          </div>
          <div className="py-2.5 flex justify-between gap-3">
            <dt className="text-slate-400">How Ready</dt>
            <dd className="font-mono text-violet-300 tabular-nums">{analysis.readinessScore}/100</dd>
          </div>
          <div className="py-2.5 flex justify-between gap-3">
            <dt className="text-slate-400">Top Skill Needed</dt>
            <dd className="text-amber-300 text-right">{topGap?.skill || 'None'}</dd>
          </div>
          <div className="py-2.5 flex justify-between gap-3">
            <dt className="text-slate-400">Days Done</dt>
            <dd className="font-mono text-slate-200 tabular-nums">
              {completedTaskIds.length}/{analysis.roadmapTasks.length} completed
            </dd>
          </div>
          <div className="py-2.5 flex justify-between gap-3">
            <dt className="text-slate-400">Projects Done</dt>
            <dd className="font-mono text-slate-200 tabular-nums">{shippedCount}/3</dd>
          </div>
        </dl>

        <div className="pt-2 space-y-2">
          <div className="text-xs font-medium text-slate-300">Try asking one of these questions:</div>
          <div className="space-y-2">
            {suggestedPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isThinking}
                onClick={() => onSendQuestion(prompt)}
                className="w-full text-left p-2.5 rounded-lg bg-[#080D1B] border border-slate-800 hover:border-violet-500/60 text-xs text-slate-300 hover:text-white transition-colors disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Conversational Guide Thread */}
      <section className="lg:col-span-8 bg-[#0F1629] border border-slate-800/90 rounded-xl flex flex-col h-[640px]">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600/20 border border-violet-500/40 flex items-center justify-center text-violet-300">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                My AI Career Guide
              </h3>
              <p className="text-xs text-slate-400">
                Ask any doubt about skills, projects, study schedule, or internships in simple words
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {agentMessages.map((msg: AgentMessage) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300 shrink-0 mt-0.5">
                    <Bot className="w-3.5 h-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 ${
                    isUser
                      ? 'bg-violet-600 text-white text-sm'
                      : 'bg-[#080D1B] border border-slate-800/90'
                  }`}
                >
                  {isUser ? (
                    <p className="leading-relaxed">{msg.content}</p>
                  ) : (
                    <FormattedReply text={msg.content} />
                  )}
                  <div
                    className={`mt-2 text-[11px] font-mono ${
                      isUser ? 'text-violet-200/80' : 'text-slate-500'
                    }`}
                  >
                    {msg.source === 'sample' ? 'Sample Welcome' : isUser ? profile.name : 'Gemini AI Guide'} ·{' '}
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>

                {isUser && (
                  <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300 shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            );
          })}

          {isThinking && (
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300 shrink-0">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              </div>
              <div className="px-4 py-3 rounded-xl bg-[#080D1B] border border-slate-800/90 text-xs text-slate-400">
                Checking {profile.name}&apos;s skills and plan...
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          <div ref={endRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-800/80 flex items-center gap-2.5 bg-[#0B1120] rounded-b-xl"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask anything about ${profile.preferredCareer}, coding practice, or projects...`}
            aria-label="Ask My AI Career Guide"
            className="flex-1 px-4 py-2.5 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            disabled={isThinking || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            Ask My AI Guide
          </button>
        </form>
      </section>
    </div>
  );
}
