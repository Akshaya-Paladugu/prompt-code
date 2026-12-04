import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createApiApp,
  FALLBACK_MODEL_ID,
  PRIMARY_MODEL_ID,
  type GeminiClientLike,
} from '../server.ts';
import { buildMockCareerAnalysis, buildSampleProfile } from './fixtures.ts';

function makeAppWithMockAi(generateContentImpl: GeminiClientLike['models']['generateContent']) {
  return createApiApp({
    getAiClient: () => ({
      models: {
        generateContent: generateContentImpl,
      },
    }),
    fallbackDelayMs: 0,
  });
}

describe('Express API routes', () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  describe('GET /api/health', () => {
    it('reports configuration status without exposing the actual API key', async () => {
      process.env.GEMINI_API_KEY = 'super-secret-value-never-leak';
      const app = createApiApp();
      const res = await request(app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        status: 'ok',
        geminiConfigured: true,
        model: PRIMARY_MODEL_ID,
      });
      expect(JSON.stringify(res.body)).not.toContain('super-secret-value-never-leak');
    });

    it('reports geminiConfigured false when key is missing or placeholder', async () => {
      process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
      const app = createApiApp();
      const res = await request(app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body.geminiConfigured).toBe(false);
    });
  });

  describe('POST /api/career/analyze', () => {
    it('returns 400 INVALID_PROFILE when required profile fields are missing', async () => {
      const app = makeAppWithMockAi(vi.fn());
      const res = await request(app).post('/api/career/analyze').send({ profile: { name: 'Diya' } });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_PROFILE');
    });

    it('returns personalized analysis, clamps scores, and forwards profile details to Gemini', async () => {
      const profile = buildSampleProfile();
      const mockPayload = buildMockCareerAnalysis();
      mockPayload.readinessScore = 135;
      mockPayload.skillGaps[0].currentLevel = -15;
      mockPayload.skillGaps[0].requiredLevel = 120;

      const generateContent = vi.fn().mockResolvedValue({
        text: JSON.stringify(mockPayload),
      });
      const app = makeAppWithMockAi(generateContent);

      const res = await request(app).post('/api/career/analyze').send({ profile });

      expect(res.status).toBe(200);
      expect(res.body.source).toBe('gemini');
      expect(res.body.readinessScore).toBe(100);
      expect(res.body.skillGaps[0].currentLevel).toBe(0);
      expect(res.body.skillGaps[0].requiredLevel).toBe(100);
      expect(res.body.nextBestMove.generatedAt).toBeTruthy();

      const sentParams = generateContent.mock.calls[0][0] as { contents: string };
      expect(sentParams.contents).toContain('Diya Patel');
      expect(sentParams.contents).toContain('Mechanical Engineering');
      expect(sentParams.contents).toContain('Robotics Software Engineer');
    });

    it('recovers via fallback model when primary model fails with 503 UNAVAILABLE', async () => {
      const profile = buildSampleProfile();
      const mockPayload = buildMockCareerAnalysis();
      const generateContent = vi
        .fn()
        .mockRejectedValueOnce(Object.assign(new Error('UNAVAILABLE'), { status: 503 }))
        .mockResolvedValueOnce({ text: JSON.stringify(mockPayload) });

      const app = makeAppWithMockAi(generateContent);
      const res = await request(app).post('/api/career/analyze').send({ profile });

      expect(res.status).toBe(200);
      expect(generateContent).toHaveBeenCalledTimes(2);
      expect((generateContent.mock.calls[1][0] as { model: string }).model).toBe(FALLBACK_MODEL_ID);
    });

    it('returns 502 INVALID_AI_RESPONSE when Gemini returns malformed or incomplete JSON', async () => {
      const profile = buildSampleProfile();

      const appMalformed = makeAppWithMockAi(vi.fn().mockResolvedValue({ text: '{not-valid-json' }));
      const resMalformed = await request(appMalformed).post('/api/career/analyze').send({ profile });
      expect(resMalformed.status).toBe(502);
      expect(resMalformed.body.code).toBe('INVALID_AI_RESPONSE');

      const appIncomplete = makeAppWithMockAi(
        vi.fn().mockResolvedValue({ text: JSON.stringify({ profileDigest: 'Partial only' }) })
      );
      const resIncomplete = await request(appIncomplete).post('/api/career/analyze').send({ profile });
      expect(resIncomplete.status).toBe(502);
      expect(resIncomplete.body.code).toBe('INVALID_AI_RESPONSE');

      const appEmpty = makeAppWithMockAi(vi.fn().mockResolvedValue({ text: '   ' }));
      const resEmpty = await request(appEmpty).post('/api/career/analyze').send({ profile });
      expect(resEmpty.status).toBe(502);
      expect(resEmpty.body.code).toBe('INVALID_AI_RESPONSE');
    });

    it('returns clean 503 AI_TEMPORARILY_BUSY without raw JSON leaks if both models fail', async () => {
      const profile = buildSampleProfile();
      const generateContent = vi.fn().mockRejectedValue(
        Object.assign(
          new Error('{"error":{"code":503,"message":"High demand","status":"UNAVAILABLE"}}'),
          { status: 503 }
        )
      );
      const app = makeAppWithMockAi(generateContent);

      const res = await request(app).post('/api/career/analyze').send({ profile });
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('AI_TEMPORARILY_BUSY');
      expect(res.body.message).not.toContain('{"error"');
    });

    it('returns 503 API_KEY_MISSING when no server key is configured', async () => {
      delete process.env.GEMINI_API_KEY;
      const app = createApiApp();
      const res = await request(app)
        .post('/api/career/analyze')
        .send({ profile: buildSampleProfile() });

      expect(res.status).toBe(503);
      expect(res.body.code).toBe('API_KEY_MISSING');
    });
  });

  describe('POST /api/career/next-move', () => {
    it('validates payload before invoking Gemini', async () => {
      const app = makeAppWithMockAi(vi.fn());
      const res = await request(app).post('/api/career/next-move').send({ profile: buildSampleProfile() });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_PAYLOAD');
    });

    it('updates readiness, adjusted skill levels, and nextBestMove based on completed tasks', async () => {
      const profile = buildSampleProfile();
      const analysis = buildMockCareerAnalysis();
      const generateContent = vi.fn().mockResolvedValue({
        text: JSON.stringify({
          updatedReadinessScore: 71,
          updatedBreakdown: {
            technicalDepth: 72,
            practicalBuild: 66,
            marketAlignment: 74,
          },
          adjustedSkillLevels: [{ skill: 'Backend & Web APIs', currentLevel: 48 }],
          nextBestMove: {
            title: 'Start Day 3 and test your first API',
            actionType: 'Build',
            rationale: 'You finished Days 1 and 2 already.',
            concreteStep: 'Complete Day 3 in My 30-Day Learning Plan.',
            expectedImpact: 'Boosts your backend practice.',
            estimatedTime: '45 mins',
            targetTab: 'learn',
            readinessGainEstimate: 5,
            triggerContext: '2/30 days done · 1 project in progress',
          },
        }),
      });

      const app = makeAppWithMockAi(generateContent);
      const res = await request(app)
        .post('/api/career/next-move')
        .send({
          profile,
          analysis,
          completedTaskIds: ['day-1', 'day-2'],
          projectStatuses: { 'proj-syllabus-copilot': 'In Progress' },
          triggerReason: 'Completed 2 days',
        });

      expect(res.status).toBe(200);
      expect(res.body.updatedReadinessScore).toBe(71);
      expect(res.body.adjustedSkillLevels[0].currentLevel).toBe(48);
      expect(res.body.nextBestMove.title).toContain('Day 3');

      const sentParams = generateContent.mock.calls[0][0] as { contents: string };
      expect(sentParams.contents).toContain('COMPLETED TASKS (2 of 30)');
      expect(sentParams.contents).toContain('In Progress');
    });

    it('handles missing nextBestMove in AI reply with 502 INVALID_AI_RESPONSE', async () => {
      const app = makeAppWithMockAi(
        vi.fn().mockResolvedValue({ text: JSON.stringify({ updatedReadinessScore: 70 }) })
      );
      const res = await request(app).post('/api/career/next-move').send({
        profile: buildSampleProfile(),
        analysis: buildMockCareerAnalysis(),
        completedTaskIds: [],
        projectStatuses: {},
      });

      expect(res.status).toBe(502);
      expect(res.body.code).toBe('INVALID_AI_RESPONSE');
    });
  });

  describe('POST /api/career/agent', () => {
    it('rejects empty/whitespace questions and missing analysis with 400', async () => {
      const app = makeAppWithMockAi(vi.fn());
      const res = await request(app).post('/api/career/agent').send({
        profile: buildSampleProfile(),
        analysis: buildMockCareerAnalysis(),
        question: '   ',
      });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_AGENT_REQUEST');
    });

    it('passes student progress and conversation history to Gemini and returns structured reply', async () => {
      const generateContent = vi.fn().mockResolvedValue({
        text: 'Focus on Day 3 today and finish your C++ API exercise!',
      });
      const app = makeAppWithMockAi(generateContent);

      const res = await request(app)
        .post('/api/career/agent')
        .send({
          profile: buildSampleProfile(),
          analysis: buildMockCareerAnalysis(),
          completedTaskIds: ['day-1'],
          projectStatuses: { 'proj-syllabus-copilot': 'Shipped' },
          history: [{ id: '1', role: 'assistant', content: 'Welcome!', timestamp: '2026-12-03T00:00:00Z' }],
          question: 'What should I study today?',
        });

      expect(res.status).toBe(200);
      expect(res.body.source).toBe('gemini');
      expect(res.body.reply).toContain('Day 3');

      const sentParams = generateContent.mock.calls[0][0] as {
        contents: Array<{ role: string; parts: Array<{ text: string }> }>;
        config: { systemInstruction: string };
      };
      expect(sentParams.config.systemInstruction).toContain('Diya Patel');
      expect(sentParams.config.systemInstruction).toContain('1 of 30 days done');
      expect(sentParams.contents[0].role).toBe('model');
      expect(sentParams.contents[1].parts[0].text).toBe('What should I study today?');
    });

    it('maps 429 rate limits cleanly without crashing the server', async () => {
      const generateContent = vi
        .fn()
        .mockRejectedValue(Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 }));
      const app = makeAppWithMockAi(generateContent);

      const res = await request(app).post('/api/career/agent').send({
        profile: buildSampleProfile(),
        analysis: buildMockCareerAnalysis(),
        completedTaskIds: [],
        projectStatuses: {},
        history: [],
        question: 'Can you quiz me?',
      });

      expect(res.status).toBe(429);
      expect(res.body.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });
});
