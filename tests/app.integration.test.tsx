import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.tsx';
import { buildMockCareerAnalysis } from './fixtures.ts';

describe('App end-to-end integration journey', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('shows advisory banner when Gemini API key is missing, handles analysis failure alerts cleanly, and toggles mobile menu', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.endsWith('/api/health')) {
          return new Response(
            JSON.stringify({ status: 'ok', geminiConfigured: false, model: 'gemini-4-hydrogen' }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({ code: 'AI_TEMPORARILY_BUSY', message: 'High traffic right now.' }),
          { status: 503 }
        );
      })
    );

    render(<App />);
    expect(await screen.findByText(/Gemini API key is not added yet/i)).toBeInTheDocument();

    // Trigger mobile drawer open/close
    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    await user.click(screen.getByRole('button', { name: 'Close navigation menu' }));

    // Trigger live analysis failure and dismiss error alert cleanly
    await user.click(screen.getByRole('button', { name: /Find My Career with Live AI/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('High traffic right now.');
    await user.click(screen.getByRole('button', { name: 'Dismiss error' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('completes the full student journey, handles errors safely, persists across reload, and resets demo cleanly', async () => {
    const user = userEvent.setup();
    const generatedAnalysis = buildMockCareerAnalysis();

    let agentCallCount = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.endsWith('/api/health')) {
        return new Response(
          JSON.stringify({ status: 'ok', geminiConfigured: true, model: 'gemini-4-hydrogen' }),
          { status: 200 }
        );
      }

      if (url.endsWith('/api/career/analyze')) {
        return new Response(JSON.stringify(generatedAnalysis), { status: 200 });
      }

      if (url.endsWith('/api/career/next-move')) {
        return new Response(
          JSON.stringify({
            updatedReadinessScore: 74,
            updatedBreakdown: { technicalDepth: 75, practicalBuild: 70, marketAlignment: 77 },
            adjustedSkillLevels: [{ skill: 'Backend & Web APIs', currentLevel: 55 }],
            nextBestMove: {
              title: 'Start Day 3 and build your robotics telemetry API',
              actionType: 'Build',
              rationale: 'Great progress finishing Day 1 and Day 2!',
              concreteStep: 'Build a small status endpoint in C++ or Node.',
              expectedImpact: 'Raises practical build readiness.',
              estimatedTime: '60 mins',
              targetTab: 'build',
              readinessGainEstimate: 7,
              triggerContext: '2/30 days done · 0 projects finished',
            },
            generatedAt: '2026-12-03T12:30:00.000Z',
          }),
          { status: 200 }
        );
      }

      if (url.endsWith('/api/career/agent')) {
        agentCallCount += 1;
        if (agentCallCount === 1) {
          return new Response(
            JSON.stringify({
              code: 'AI_TEMPORARILY_BUSY',
              message: 'The AI service is experiencing high traffic right now.',
            }),
            { status: 503 }
          );
        }
        return new Response(
          JSON.stringify({
            reply: 'Diya, since you already completed Day 1 and Day 2, try starting Syllabus-to-Sprint next.',
            source: 'gemini',
            timestamp: '2026-12-03T12:35:00.000Z',
          }),
          { status: 200 }
        );
      }

      return new Response(null, { status: 404 });
    });

    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = render(<App />);

    // 1. Verify initial dashboard renders
    expect(screen.getByText('Welcome to CareerOS!')).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/health'));

    // 2. Enter discovery assessment, clear sample, fill profile, submit
    await user.click(screen.getByRole('button', { name: /Start My Career Journey/i }));
    await user.click(screen.getByRole('button', { name: 'Start Fresh Form' }));
    await user.type(screen.getByLabelText('What is your name?'), 'Diya Patel');
    await user.type(screen.getByLabelText('Which branch or subject are you studying?'), 'Mechanical Engineering');
    await user.click(screen.getByRole('button', { name: '3rd Year' }));
    await user.click(screen.getByRole('button', { name: 'Next Step' }));

    await user.click(screen.getByRole('button', { name: 'Robotics & IoT' }));
    await user.click(screen.getByRole('button', { name: 'C++' }));
    await user.click(screen.getByRole('button', { name: 'Next Step' }));

    await user.type(screen.getByLabelText('Which career would you like to explore?'), 'Robotics Software Engineer');
    await user.click(screen.getByRole('button', { name: 'Next Step' }));

    fireEvent.change(screen.getByLabelText(/How much time can you spend learning/i), {
      target: { value: '2.5' },
    });
    await user.click(screen.getAllByRole('button', { name: 'Find My Career' }).at(-1)!);

    // 3. Personalized Gemini career recommendations render on dashboard
    expect(
      await screen.findByRole('heading', { name: 'Robotics Software Engineer' })
    ).toBeInTheDocument();
    expect(screen.getAllByText('62%').length).toBeGreaterThanOrEqual(1);

    // 4. Open Learning Plan, review skill gaps, tick Day 1 & Day 2, refresh Next Best Move
    await user.click(screen.getByRole('button', { name: /My 30-Day Learning Plan/i }));
    expect(screen.getByText('Skills I Need to Learn')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark Day 1 as done' }));
    await user.click(screen.getByRole('button', { name: 'Mark Day 2 as done' }));
    expect(screen.getByText(/Nice work! \(2\/30 days done\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Update My Learning Plan/i }));
    await waitFor(() => expect(screen.getAllByText('74%').length).toBeGreaterThanOrEqual(1));

    // 5. Open My Projects & update project status
    await user.click(screen.getByRole('button', { name: /My Projects/i }));
    const finishButtons = screen.getAllByRole('button', { name: 'Finished' });
    await user.click(finishButtons[0]);

    // 6. Open My AI Career Guide, trigger failure then recover
    await user.click(screen.getByRole('button', { name: /My AI Career Guide/i }));
    const agentInput = screen.getByLabelText('Ask My AI Career Guide');
    await user.type(agentInput, 'What project should I work on?');
    await user.click(screen.getByRole('button', { name: 'Ask My AI Guide' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The AI service is experiencing high traffic right now.'
    );

    await user.type(agentInput, 'Try again: what project next?');
    await user.click(screen.getByRole('button', { name: 'Ask My AI Guide' }));
    expect(
      await screen.findByText(/since you already completed Day 1 and Day 2/i)
    ).toBeInTheDocument();

    // 7. Simulate full browser reload by unmounting and remounting from localStorage
    unmount();
    render(<App />);
    expect(screen.getByText('Diya Patel')).toBeInTheDocument();
    expect(screen.getAllByText('74%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Start Day 3 and build your robotics telemetry API/i)).toBeInTheDocument();

    // 8. Reset Sample Student restores Aarav Sharma demo
    await user.click(screen.getByRole('button', { name: 'Reset Sample Student' }));
    expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();
    expect(screen.getAllByText('48%').length).toBeGreaterThanOrEqual(1);
  });
});
