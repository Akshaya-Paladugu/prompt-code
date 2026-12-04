import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BuildShowcaseBlock } from '../src/components/BuildShowcaseBlock.tsx';
import { CareerAgentBlock } from '../src/components/CareerAgentBlock.tsx';
import {
  ReadinessGauge,
  SkillComparisonBars,
  SkillRadarChart,
  WeeklyProgressChart,
} from '../src/components/Charts.tsx';
import { DiscoveryAssessment } from '../src/components/DiscoveryAssessment.tsx';
import { LearnUpskillBlock } from '../src/components/LearnUpskillBlock.tsx';
import { OverviewHub } from '../src/components/OverviewHub.tsx';
import { SAMPLE_SECOND_YEAR_JOURNEY } from '../src/data/sampleJourney.ts';
import type { CareerOSWorkspaceState } from '../src/types/career.ts';
import { buildMockCareerAnalysis, buildSampleProfile } from './fixtures.ts';

function cloneSampleWorkspace(): CareerOSWorkspaceState {
  return structuredClone(SAMPLE_SECOND_YEAR_JOURNEY);
}

describe('Charts components', () => {
  it('clamps ReadinessGauge score and renders breakdown bars', () => {
    render(
      <ReadinessGauge
        score={130}
        breakdown={{ technicalDepth: 70, practicalBuild: -5, marketAlignment: 88 }}
      />
    );
    expect(screen.getByRole('img', { name: 'Overall career readiness 100%' })).toBeInTheDocument();
    expect(screen.getByText('My Current Skills')).toBeInTheDocument();
    expect(screen.getByText('70/100')).toBeInTheDocument();
    expect(screen.getByText('0/100')).toBeInTheDocument();
  });

  it('shows fallback on SkillRadarChart with fewer than 3 skills and renders polygon & hover state when >= 3', () => {
    const { rerender } = render(
      <SkillRadarChart skills={SAMPLE_SECOND_YEAR_JOURNEY.analysis.skillGaps.slice(0, 2)} />
    );
    expect(screen.getByText(/Fill in your profile to see your skill chart/i)).toBeInTheDocument();

    rerender(<SkillRadarChart skills={SAMPLE_SECOND_YEAR_JOURNEY.analysis.skillGaps} />);
    expect(screen.getByText(/Move mouse over dots to see scores/i)).toBeInTheDocument();
    const firstNodeGroup = document.querySelector('svg g.cursor-pointer');
    expect(firstNodeGroup).not.toBeNull();
    if (firstNodeGroup) {
      fireEvent.mouseEnter(firstNodeGroup);
      expect(screen.getByText(/Backend & Web APIs: 25% now \/ 80% goal/i)).toBeInTheDocument();
      fireEvent.mouseLeave(firstNodeGroup);
    }
  });

  it('invokes onSelectSkill in SkillComparisonBars and computes WeeklyProgressChart stats', async () => {
    const user = userEvent.setup();
    const onSelectSkill = vi.fn();
    render(
      <>
        <SkillComparisonBars
          skills={SAMPLE_SECOND_YEAR_JOURNEY.analysis.skillGaps.slice(0, 3)}
          selectedSkill="Backend & Web APIs"
          onSelectSkill={onSelectSkill}
        />
        <WeeklyProgressChart
          tasks={SAMPLE_SECOND_YEAR_JOURNEY.analysis.roadmapTasks}
          completedTaskIds={['day-1', 'day-2']}
        />
      </>
    );

    await user.click(screen.getByRole('button', { name: /TypeScript Basics/i }));
    expect(onSelectSkill).toHaveBeenCalledWith('TypeScript Basics');
    expect(screen.getByText('2/7')).toBeInTheDocument();
  });
});

describe('DiscoveryAssessment component', () => {
  it('validates required fields and submits trimmed student assessment', async () => {
    const user = userEvent.setup();
    const onRunAnalysis = vi.fn().mockResolvedValue(undefined);
    const onLoadSample = vi.fn();

    render(
      <DiscoveryAssessment
        initialProfile={SAMPLE_SECOND_YEAR_JOURNEY.profile}
        isSampleActive={true}
        isAnalyzing={false}
        errorMessage={null}
        onRunAnalysis={onRunAnalysis}
        onLoadSample={onLoadSample}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Start Fresh Form' }));

    // Empty Step 1 blocks advancement
    await user.click(screen.getByRole('button', { name: 'Next Step' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/enter your name and your branch/i);

    await user.type(screen.getByLabelText('What is your name?'), '  Riya Verma  ');
    await user.type(screen.getByLabelText('Which branch or subject are you studying?'), '  ECE  ');
    await user.click(screen.getByRole('button', { name: '3rd Year' }));
    await user.click(screen.getByRole('button', { name: 'Next Step' }));

    // Step 2: toggle & customize interests, add/upgrade/remove skills
    await user.click(screen.getByRole('button', { name: 'Robotics & IoT' }));
    const customInterestInput = screen.getByPlaceholderText(/Type another subject you enjoy/i);
    await user.type(customInterestInput, 'Edge AI{enter}');

    await user.click(screen.getByRole('button', { name: 'Python' }));
    await user.click(screen.getByRole('button', { name: 'Intermediate' }));
    await user.type(screen.getByPlaceholderText(/Add another language or tool/i), 'Docker');
    await user.click(screen.getByRole('button', { name: /Add Skill/i }));
    expect(screen.getByText('Docker')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove Docker' }));
    expect(screen.queryByText('Docker')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next Step' }));

    // Step 3: empty preferredCareer blocks advancement, then fill career + purpose + experience
    await user.click(screen.getByRole('button', { name: 'Next Step' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/enter a career you want to explore/i);

    await user.type(screen.getByLabelText('Which career would you like to explore?'), '  Embedded AI Engineer  ');
    await user.type(screen.getByLabelText(/What do you want to achieve/i), 'Build real-time robot vision');
    await user.type(screen.getByLabelText(/What projects, coding practice/i), 'Arduino rover');
    await user.click(screen.getByRole('button', { name: 'Next Step' }));

    // Step 4: test Back button, custom strength/weakness, and daily hours
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('Which career would you like to explore?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next Step' }));

    await user.click(screen.getByRole('button', { name: 'Good at solving logic problems' }));
    await user.type(screen.getByPlaceholderText(/Add something else you are good at/i), 'Fast reader{enter}');
    await user.click(screen.getByRole('button', { name: /Needs more regular DSA practice/i }));
    await user.type(screen.getByPlaceholderText(/Add something you want help with/i), 'Memory safety{enter}');
    fireEvent.change(screen.getByLabelText(/How much time can you spend learning/i), {
      target: { value: '3.5' },
    });

    await user.click(screen.getByRole('button', { name: 'Find My Career' }));
    expect(onRunAnalysis).toHaveBeenCalledTimes(1);
    const submitted = onRunAnalysis.mock.calls[0][0];
    expect(submitted.name).toBe('Riya Verma');
    expect(submitted.branch).toBe('ECE');
    expect(submitted.preferredCareer).toBe('Embedded AI Engineer');
    expect(submitted.dailyHours).toBe(3.5);
    expect(submitted.interests).toEqual(expect.arrayContaining(['Robotics & IoT', 'Edge AI']));
    expect(submitted.existingSkills).toEqual([{ name: 'Python', level: 'Intermediate' }]);
    expect(submitted.strengths).toEqual(
      expect.arrayContaining(['Good at solving logic problems', 'Fast reader'])
    );
    expect(submitted.weaknesses).toEqual(expect.arrayContaining(['Memory safety']));
  });

  it('calls onLoadSample and onCancel when triggered', async () => {
    const user = userEvent.setup();
    const onLoadSample = vi.fn();
    const onCancel = vi.fn();
    render(
      <DiscoveryAssessment
        initialProfile={SAMPLE_SECOND_YEAR_JOURNEY.profile}
        isSampleActive={true}
        isAnalyzing={false}
        errorMessage={null}
        onRunAnalysis={vi.fn()}
        onLoadSample={onLoadSample}
        onCancel={onCancel}
      />
    );
    await user.click(screen.getByRole('button', { name: /Load Sample Student/i }));
    expect(onLoadSample).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: /Back to Dashboard/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('OverviewHub component', () => {
  it('renders welcome message, headings, and routes all navigation CTAs cleanly', async () => {
    const user = userEvent.setup();
    const onNavigateTab = vi.fn();
    const onRecomputeNextMove = vi.fn().mockResolvedValue(undefined);
    const onRunFullAnalysis = vi.fn().mockResolvedValue(undefined);

    render(
      <OverviewHub
        workspace={cloneSampleWorkspace()}
        isUpdatingNextMove={false}
        nextMoveNeedsRefresh={false}
        onRecomputeNextMove={onRecomputeNextMove}
        onNavigateTab={onNavigateTab}
        onRunFullAnalysis={onRunFullAnalysis}
        isAnalyzing={false}
      />
    );

    expect(screen.getByText('Welcome to CareerOS!')).toBeInTheDocument();
    expect(screen.getByText(/How Ready Am I\?/i)).toBeInTheDocument();
    expect(screen.getByText('Explore My Career')).toBeInTheDocument();
    expect(screen.getByText('My Progress')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Start My Career Journey/i }));
    expect(onNavigateTab).toHaveBeenCalledWith('profile');

    await user.click(screen.getByRole('button', { name: /Ask My AI Guide/i }));
    expect(onNavigateTab).toHaveBeenCalledWith('agent');

    await user.click(screen.getAllByRole('button', { name: /Start Learning/i })[0]);
    expect(onNavigateTab).toHaveBeenCalledWith('learn');

    await user.click(screen.getByRole('button', { name: /Check My Skills/i }));
    expect(onNavigateTab).toHaveBeenCalledWith('learn');

    await user.click(screen.getByRole('button', { name: /Track My Progress/i }));
    expect(onNavigateTab).toHaveBeenCalledWith('learn');

    await user.click(screen.getByRole('button', { name: /View My Projects/i }));
    expect(onNavigateTab).toHaveBeenCalledWith('build');

    await user.click(screen.getByRole('button', { name: /Find My Career with Live AI/i }));
    expect(onRunFullAnalysis).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Update My Learning Plan/i }));
    expect(onRecomputeNextMove).toHaveBeenCalledTimes(1);
  });
});

describe('LearnUpskillBlock component', () => {
  it('filters skills, switches weeks/status filters, toggles tasks, searches roadmap, and resets selected skill when analysis refreshes', async () => {
    const user = userEvent.setup();
    const onToggleTask = vi.fn();
    const onRecomputeNextMove = vi.fn().mockResolvedValue(undefined);
    const workspace = cloneSampleWorkspace();
    workspace.completedTaskIds = ['day-1'];

    const { rerender } = render(
      <LearnUpskillBlock
        workspace={workspace}
        onToggleTask={onToggleTask}
        nextMoveNeedsRefresh={true}
        isUpdatingNextMove={false}
        onRecomputeNextMove={onRecomputeNextMove}
      />
    );

    // Sync banner visible
    expect(screen.getByText(/Nice work! \(1\/30 days done\)/i)).toBeInTheDocument();

    // Select a different skill bar and verify details panel updates
    await user.click(screen.getByRole('button', { name: /SQL & Databases/i }));
    expect(screen.getByRole('heading', { name: 'SQL & Databases' })).toBeInTheDocument();

    // Filter tier to Advanced -> empty message shown cleanly
    await user.click(screen.getByRole('button', { name: 'Advanced' }));
    expect(screen.getByText(/No skills found in Advanced level/i)).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'All' })[0]);

    // Filter status to Done and back to All, then switch to Week 2
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText(/Day 1: TypeScript Basics/i)).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'All' })[1]);

    await user.click(screen.getByRole('button', { name: /Week 2/i }));
    expect(screen.getByText(/Day 8: Getting Clean JSON Answers/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Week 1/i }));

    // Toggle Day 2 checkbox
    await user.click(screen.getByRole('button', { name: 'Mark Day 2 as done' }));
    expect(onToggleTask).toHaveBeenCalledWith('day-2');

    // Search across roadmap
    await user.type(screen.getByLabelText('Search 30-day learning plan'), 'Embeddings');
    expect(screen.getByText(/Day 10: How Smart Search Works/i)).toBeInTheDocument();
    expect(screen.queryByText(/Day 1: TypeScript Basics/i)).not.toBeInTheDocument();

    // When a brand new Gemini analysis arrives, selectedSkillName resets cleanly
    const updatedWorkspace: CareerOSWorkspaceState = {
      ...workspace,
      profile: buildSampleProfile(),
      analysis: buildMockCareerAnalysis({
        generatedAt: '2026-12-03T12:00:00.000Z',
        skillGaps: [
          {
            skill: 'ROS 2 Navigation',
            category: 'Robotics',
            currentLevel: 20,
            requiredLevel: 85,
            tier: 'Beginner',
            priority: 'Critical',
            gapExplanation: 'Need ROS 2 pub/sub practice.',
            careerImportance: 'Core tool in robotics teams.',
          },
        ],
      }),
    };
    rerender(
      <LearnUpskillBlock
        workspace={updatedWorkspace}
        onToggleTask={onToggleTask}
        nextMoveNeedsRefresh={false}
        isUpdatingNextMove={false}
        onRecomputeNextMove={onRecomputeNextMove}
      />
    );
    expect(screen.getByRole('heading', { name: 'ROS 2 Navigation' })).toBeInTheDocument();
  });
});

describe('BuildShowcaseBlock component', () => {
  it('changes project status, expands/collapses build steps, and copies README template', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const onUpdateProjectStatus = vi.fn();
    render(
      <BuildShowcaseBlock
        workspace={cloneSampleWorkspace()}
        onUpdateProjectStatus={onUpdateProjectStatus}
        nextMoveNeedsRefresh={false}
        isUpdatingNextMove={false}
        onRecomputeNextMove={vi.fn()}
      />
    );

    expect(screen.getByText('My Projects')).toBeInTheDocument();
    const inProgressButtons = screen.getAllByRole('button', { name: 'In Progress' });
    await user.click(inProgressButtons[0]);
    expect(onUpdateProjectStatus).toHaveBeenCalledWith('proj-syllabus-copilot', 'In Progress');

    await user.click(screen.getByRole('button', { name: /Copy README Template/i }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('Syllabus-to-Sprint');
    expect(await screen.findByText('Copied README')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Hide Steps & GitHub Tips/i }));
    expect(screen.queryByText(/How to Build This Step by Step/i)).not.toBeInTheDocument();
  });
});

describe('CareerAgentBlock component', () => {
  it('blocks empty questions, sends valid and suggested questions, renders headings safely, and handles loading/error states', async () => {
    const user = userEvent.setup();
    const onSendQuestion = vi.fn().mockResolvedValue(undefined);
    const workspace = cloneSampleWorkspace();
    workspace.agentMessages.push({
      id: 'xss-check',
      role: 'assistant',
      content: '### Weekly Plan\n- Use `<script>alert(1)</script>` safely as **plain text**.',
      timestamp: '2026-12-03T07:00:00.000Z',
      source: 'gemini',
    });

    const { rerender } = render(
      <CareerAgentBlock
        workspace={workspace}
        isThinking={false}
        errorMessage={null}
        onSendQuestion={onSendQuestion}
      />
    );

    // Unsafe HTML tag is rendered visibly as text, never injected as a DOM <script>
    expect(document.querySelector('script')).toBeNull();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Weekly Plan' })).toBeInTheDocument();

    // Blank/whitespace input keeps submit button disabled
    const input = screen.getByLabelText('Ask My AI Career Guide');
    const submitBtn = screen.getByRole('button', { name: 'Ask My AI Guide' });
    await user.type(input, '    ');
    expect(submitBtn).toBeDisabled();

    await user.clear(input);
    await user.type(input, 'How should I start Day 1?');
    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);
    expect(onSendQuestion).toHaveBeenCalledWith('How should I start Day 1?');

    // Quick suggested question button
    await user.click(screen.getByRole('button', { name: /What should I study this week/i }));
    expect(onSendQuestion).toHaveBeenCalledWith(
      expect.stringContaining('What should I study this week')
    );

    // Loading & error states
    rerender(
      <CareerAgentBlock
        workspace={workspace}
        isThinking={true}
        errorMessage="AI service is temporarily busy."
        onSendQuestion={onSendQuestion}
      />
    );
    expect(screen.getByText(/Checking Aarav Sharma's skills and plan/i)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('AI service is temporarily busy.');
  });
});
