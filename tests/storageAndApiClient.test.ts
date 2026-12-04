import fs from 'fs';
import path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SAMPLE_SECOND_YEAR_JOURNEY } from '../src/data/sampleJourney.ts';
import {
  askCareerAgent,
  CareerApiError,
  checkApiHealth,
  recomputeNextBestMove,
  runCareerAnalysis,
} from '../src/services/careerApi.ts';
import {
  loadWorkspaceState,
  resetToSampleJourney,
  saveWorkspaceState,
} from '../src/utils/storage.ts';
import { buildMockCareerAnalysis, buildSampleProfile } from './fixtures.ts';

function collectFrontendFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFrontendFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('storage utilities & frontend API security', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  describe('localStorage persistence', () => {
    it('returns sample journey when localStorage is empty', () => {
      const state = loadWorkspaceState();
      expect(state.profile.name).toBe(SAMPLE_SECOND_YEAR_JOURNEY.profile.name);
      expect(state.analysis.roadmapTasks).toHaveLength(30);
    });

    it('saves and reloads customized workspace state cleanly', () => {
      const customState = {
        ...structuredClone(SAMPLE_SECOND_YEAR_JOURNEY),
        profile: buildSampleProfile(),
        analysis: buildMockCareerAnalysis(),
        completedTaskIds: ['day-1', 'day-2'],
        pendingPlanRefresh: true,
      };
      saveWorkspaceState(customState);

      const loaded = loadWorkspaceState();
      expect(loaded.profile.name).toBe('Diya Patel');
      expect(loaded.completedTaskIds).toEqual(['day-1', 'day-2']);
      expect(loaded.pendingPlanRefresh).toBe(true);
    });

    it('falls back safely when localStorage contains corrupted JSON or incomplete object', () => {
      window.localStorage.setItem('careeros_workspace_v1', '{broken-json');
      expect(loadWorkspaceState().profile.id).toBe(SAMPLE_SECOND_YEAR_JOURNEY.profile.id);

      window.localStorage.setItem('careeros_workspace_v1', JSON.stringify({ profile: { name: 'Bad' } }));
      expect(loadWorkspaceState().analysis.roadmapTasks).toHaveLength(30);
    });

    it('ignores storage quota errors without throwing and resets cleanly', () => {
      const setItemSpy = vi
        .spyOn(Storage.prototype, 'setItem')
        .mockImplementation(() => {
          throw new Error('QuotaExceededError');
        });
      expect(() => saveWorkspaceState(SAMPLE_SECOND_YEAR_JOURNEY)).not.toThrow();
      setItemSpy.mockRestore();

      const reset = resetToSampleJourney();
      expect(reset.profile.name).toBe('Aarav Sharma');
      expect(reset.completedTaskIds).toEqual([]);
    });
  });

  describe('careerApi client wrappers', () => {
    it('fetches health, analysis, next-move, and agent endpoints with expected payloads', async () => {
      const analysis = buildMockCareerAnalysis();
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ status: 'ok', geminiConfigured: true, model: 'gemini-4-hydrogen' }), {
            status: 200,
          })
        )
        .mockResolvedValueOnce(new Response(JSON.stringify(analysis), { status: 200 }))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              updatedReadinessScore: 68,
              updatedBreakdown: analysis.readinessBreakdown,
              adjustedSkillLevels: [],
              nextBestMove: analysis.nextBestMove,
              generatedAt: '2026-12-03T11:00:00.000Z',
            }),
            { status: 200 }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              reply: 'Start with Day 1.',
              source: 'gemini',
              timestamp: '2026-12-03T11:01:00.000Z',
            }),
            { status: 200 }
          )
        );
      vi.stubGlobal('fetch', fetchMock);

      const health = await checkApiHealth();
      expect(health.geminiConfigured).toBe(true);

      const profile = buildSampleProfile();
      const analyzed = await runCareerAnalysis(profile);
      expect(analyzed.readinessScore).toBe(62);

      const next = await recomputeNextBestMove({
        profile,
        analysis,
        completedTaskIds: ['day-1'],
        projectStatuses: {},
        triggerReason: 'Task checked',
      });
      expect(next.updatedReadinessScore).toBe(68);

      const agent = await askCareerAgent({
        profile,
        analysis,
        completedTaskIds: ['day-1'],
        projectStatuses: {},
        history: [],
        question: 'What next?',
      });
      expect(agent.reply).toBe('Start with Day 1.');
    });

    it('throws CareerApiError with backend message/code and handles non-JSON failures', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(
          new Response(
            JSON.stringify({ code: 'AI_TEMPORARILY_BUSY', message: 'Server busy right now.' }),
            { status: 503 }
          )
        )
      );

      await expect(runCareerAnalysis(buildSampleProfile())).rejects.toMatchObject({
        name: 'CareerApiError',
        code: 'AI_TEMPORARILY_BUSY',
        status: 503,
        message: 'Server busy right now.',
      });

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(new Response('Internal Server Error', { status: 500 }))
      );

      try {
        await checkApiHealth();
        expect.fail('Expected CareerApiError');
      } catch (err) {
        expect(err).toBeInstanceOf(CareerApiError);
        expect((err as CareerApiError).code).toBe('HTTP_ERROR');
        expect((err as CareerApiError).status).toBe(500);
        expect((err as CareerApiError).message).toBe('Request failed with status 500');
      }
    });
  });

  describe('security guarantees on frontend codebase', () => {
    it('never exposes server secrets or imports @google/genai inside frontend src/ modules', () => {
      const srcFiles = collectFrontendFiles(path.resolve(process.cwd(), 'src'));
      expect(srcFiles.length).toBeGreaterThan(5);

      for (const filePath of srcFiles) {
        const content = fs.readFileSync(filePath, 'utf8');
        expect(content).not.toMatch(/import\s+.*@google\/genai/);
        expect(content).not.toMatch(/process\.env\.GEMINI_API_KEY/);
        expect(content).not.toMatch(/dangerouslySetInnerHTML/);
      }
    });
  });
});
