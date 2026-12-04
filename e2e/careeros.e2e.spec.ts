import { expect, test } from '@playwright/test';
import { SAMPLE_SECOND_YEAR_JOURNEY } from '../src/data/sampleJourney.ts';

function createE2EAnalysis() {
  const analysis = structuredClone(SAMPLE_SECOND_YEAR_JOURNEY.analysis);
  analysis.source = 'gemini';
  analysis.generatedAt = '2026-12-03T15:00:00.000Z';
  analysis.readinessScore = 64;
  analysis.careerPaths = [
    {
      title: 'Robotics Software Engineer',
      matchScore: 95,
      whyItMatches: 'Matches your Mechanical background and C++ experience.',
      coreFocus: 'Modern C++ + ROS 2 + Linux',
      targetRoles: ['Robotics Intern', 'Autonomy Engineer'],
      marketDemand: 'Very High',
    },
    ...analysis.careerPaths.slice(1),
  ];
  analysis.nextBestMove = {
    title: 'Complete Day 1 & Day 2 to strengthen your foundation',
    actionType: 'Learn',
    rationale: 'Starting the first two daily lessons boosts core engineering readiness.',
    concreteStep: 'Open My 30-Day Learning Plan and finish Day 1.',
    expectedImpact: 'Improves backend and robotics scripting confidence.',
    estimatedTime: '90 mins',
    targetTab: 'learn',
    readinessGainEstimate: 6,
    generatedAt: '2026-12-03T15:00:00.000Z',
    triggerContext: 'Personalized Gemini Plan · 0/30 days done',
  };
  return analysis;
}

test.describe('CareerOS complete student E2E journey', () => {
  test('completes full journey from onboarding to AI guide, persists across reload, and handles mobile & API failure gracefully', async ({
    page,
  }) => {
    const analysis = createE2EAnalysis();
    let failNextMoveOnce = true;

    await page.route('**/api/health', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'ok',
          geminiConfigured: true,
          model: 'gemini-4-hydrogen',
        }),
      });
    });

    await page.route('**/api/career/analyze', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(analysis),
      });
    });

    await page.route('**/api/career/next-move', async (route) => {
      if (failNextMoveOnce) {
        failNextMoveOnce = false;
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'AI_TEMPORARILY_BUSY',
            message: 'The AI service is experiencing high traffic right now. Please try again.',
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          updatedReadinessScore: 76,
          updatedBreakdown: { technicalDepth: 77, practicalBuild: 72, marketAlignment: 79 },
          adjustedSkillLevels: [{ skill: 'Backend & Web APIs', currentLevel: 52 }],
          nextBestMove: {
            title: 'Move to Day 2 & mark your first project In Progress',
            actionType: 'Build',
            rationale: 'Day 1 is complete and you are ready to apply it.',
            concreteStep: 'Switch to My Projects and begin Syllabus-to-Sprint.',
            expectedImpact: 'Turns daily learning into portfolio work.',
            estimatedTime: '45 mins',
            targetTab: 'build',
            readinessGainEstimate: 8,
            triggerContext: '1/30 days done · 0 projects finished',
          },
          generatedAt: '2026-12-03T15:15:00.000Z',
        }),
      });
    });

    await page.route('**/api/career/agent', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reply: 'Great job Diya! Since Day 1 is finished, focus on connecting your project API next.',
          source: 'gemini',
          timestamp: '2026-12-03T15:20:00.000Z',
        }),
      });
    });

    // 1. Open application
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Welcome to CareerOS!' })).toBeVisible();

    // 2. Complete Discovery Assessment
    await page.getByRole('button', { name: 'Start My Career Journey' }).click();
    await page.getByRole('button', { name: 'Start Fresh Form' }).click();

    await page.getByLabel('What is your name?').fill('Diya Patel');
    await page.getByLabel('Which branch or subject are you studying?').fill('Mechanical Engineering');
    await page.getByRole('button', { name: '3rd Year' }).click();
    await page.getByRole('button', { name: 'Next Step' }).click();

    await page.getByRole('button', { name: 'Robotics & IoT' }).click();
    await page.getByRole('button', { name: 'C++' }).click();
    await page.getByRole('button', { name: 'Next Step' }).click();

    await page.getByLabel('Which career would you like to explore?').fill('Robotics Software Engineer');
    await page.getByRole('button', { name: 'Next Step' }).click();

    // Verify Step 4 actually renders before submission and allow updating daily study time
    await expect(page.getByLabel(/How much time can you spend learning/i)).toBeVisible();
    await page.getByRole('button', { name: 'Good at solving logic problems' }).click();
    await page.locator('form').getByRole('button', { name: 'Find My Career' }).click();

    // 3. Verify personalized career recommendations
    await expect(page.getByRole('heading', { name: 'Robotics Software Engineer' })).toBeVisible();
    await expect(page.getByText('64%').first()).toBeVisible();

    // 4 & 5. Review skill gaps & roadmap, update progress, verify error recovery
    await page.getByRole('button', { name: /My 30-Day Learning Plan/ }).click();
    await expect(page.getByRole('main').getByRole('heading', { name: 'Skills I Need to Learn' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { name: 'My 30-Day Learning Plan' })).toBeVisible();

    await page.getByRole('button', { name: 'Mark Day 1 as done' }).click();

    // Trigger 503 failure first, verify friendly alert banner, then retry cleanly
    await page.getByRole('button', { name: 'Update My Learning Plan' }).click();
    await expect(page.getByRole('alert')).toContainText('experiencing high traffic');
    await page.getByRole('button', { name: 'Update My Learning Plan' }).click();
    await expect(page.getByText('76%').first()).toBeVisible();

    // 6. Explore projects & change status
    await page.getByRole('button', { name: /My Projects/ }).click();
    await expect(page.getByRole('main').getByRole('heading', { name: 'My Projects' })).toBeVisible();
    await page.getByRole('button', { name: 'In Progress' }).first().click();

    // 7 & 8. Interact with AI Career Guide
    await page.getByRole('button', { name: /My AI Career Guide/ }).click();
    await page.getByLabel('Ask My AI Career Guide').fill('What should I build after Day 1?');
    await page.getByRole('button', { name: 'Ask My AI Guide' }).click();
    await expect(page.getByText(/Since Day 1 is finished/i)).toBeVisible();

    // 9. Reload page and verify persistence in browser localStorage
    await page.reload();
    await expect(page.getByText('Diya Patel', { exact: true })).toBeVisible();
    await expect(page.getByText('76%').first()).toBeVisible();
    await expect(page.getByText(/Move to Day 2/i)).toBeVisible();

    // Also verify responsive mobile navigation drawer opens and switches views cleanly
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await page.getByLabel('Workspace navigation').getByRole('button', { name: /My AI Career Guide/ }).click();
    await expect(page.getByText(/Since Day 1 is finished/i)).toBeVisible();

    // Reset back to sample student and verify across reload
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: 'Reset Sample Student' }).click();
    await page.reload();
    await expect(page.getByText('Aarav Sharma', { exact: true })).toBeVisible();
  });
});
