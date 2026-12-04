import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clampScore,
  extractReadableErrorMessage,
  FALLBACK_MODEL_ID,
  generateWithResilience,
  getGeminiClient,
  isTransientError,
  parseGeminiError,
  PRIMARY_MODEL_ID,
  sanitizeStringArray,
  sanitizeText,
  validateStudentProfile,
} from '../server.ts';

describe('server unit helpers', () => {
  const originalApiKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
  });

  describe('sanitizeText and sanitizeStringArray', () => {
    it('trims whitespace, enforces max length, and ignores non-strings', () => {
      expect(sanitizeText('   hello world   ')).toBe('hello world');
      expect(sanitizeText('abcdef', 3)).toBe('abc');
      expect(sanitizeText(12345)).toBe('');
      expect(sanitizeText(null)).toBe('');
    });

    it('filters empty items and bounds array size and item length', () => {
      const result = sanitizeStringArray(['  React  ', '', 42, 'TypeScript', 'Node'], 2, 5);
      expect(result).toEqual(['React', 'TypeS']);
      expect(sanitizeStringArray('not-an-array')).toEqual([]);
    });
  });

  describe('validateStudentProfile', () => {
    it('rejects missing objects or incomplete required fields', () => {
      expect(validateStudentProfile(null)).toBeNull();
      expect(validateStudentProfile('text')).toBeNull();
      expect(validateStudentProfile({})).toBeNull();
      expect(
        validateStudentProfile({
          name: 'Aarav',
          education: 'B.Tech',
          branch: 'CSE',
          year: '2nd Year',
          preferredCareer: '   ',
        })
      ).toBeNull();
    });

    it('sanitizes fields, normalizes skill tiers, and clamps dailyHours', () => {
      const validated = validateStudentProfile({
        name: '  Diya Patel  ',
        education: ' B.Tech ',
        branch: ' Robotics ',
        year: ' 3rd Year ',
        preferredCareer: ' Robotics Engineer ',
        interests: ['ROS 2', '', 'C++'],
        existingSkills: [
          { name: 'C++', level: 'Intermediate' },
          { name: 'Linux', level: 'InvalidTier' },
          { name: '', level: 'Advanced' },
          null,
        ],
        dailyHours: 24,
        experience: 'Line follower',
        strengths: ['Debugging'],
        weaknesses: ['Testing'],
        careerPurpose: 'Build autonomous robots',
      });

      expect(validated).not.toBeNull();
      expect(validated?.name).toBe('Diya Patel');
      expect(validated?.dailyHours).toBe(12);
      expect(validated?.interests).toEqual(['ROS 2', 'C++']);
      expect(validated?.existingSkills).toEqual([
        { name: 'C++', level: 'Intermediate' },
        { name: 'Linux', level: 'Beginner' },
      ]);

      const lowHours = validateStudentProfile({
        name: 'Sam',
        education: 'BCA',
        branch: 'IT',
        year: '1st Year',
        preferredCareer: 'Web Dev',
        dailyHours: 0,
      });
      expect(lowHours?.dailyHours).toBe(0.5);

      const badHours = validateStudentProfile({
        name: 'Sam',
        education: 'BCA',
        branch: 'IT',
        year: '1st Year',
        preferredCareer: 'Web Dev',
        dailyHours: 'abc',
      });
      expect(badHours?.dailyHours).toBe(2);
    });
  });

  describe('clampScore', () => {
    it('clamps values to [0, 100] and applies fallback for non-numeric values', () => {
      expect(clampScore(-10)).toBe(0);
      expect(clampScore(142.8)).toBe(100);
      expect(clampScore(67.6)).toBe(68);
      expect(clampScore('not-a-number', 35)).toBe(35);
      expect(clampScore(Infinity, 40)).toBe(40);
    });
  });

  describe('error parsing & extraction', () => {
    it('extracts human-readable error message from serialized JSON payloads', () => {
      const jsonBlob = JSON.stringify({
        error: { code: 503, message: 'The model is experiencing high demand.' },
      });
      expect(extractReadableErrorMessage(jsonBlob)).toBe('The model is experiencing high demand.');
      expect(extractReadableErrorMessage('{"message":"Direct message"}')).toBe('Direct message');
      expect(extractReadableErrorMessage('{broken-json')).toBe('{broken-json');
      expect(extractReadableErrorMessage('  Plain error  ')).toBe('Plain error');
    });

    it('maps Gemini errors cleanly without leaking raw JSON strings', () => {
      expect(parseGeminiError({ code: 'API_KEY_MISSING', message: 'Missing key' }).status).toBe(503);
      expect(parseGeminiError({ code: 'INVALID_AI_RESPONSE', message: 'Bad reply' }).status).toBe(502);
      expect(parseGeminiError({ status: 403, message: 'PERMISSION_DENIED' })).toEqual({
        status: 403,
        code: 'API_KEY_INVALID',
        message:
          'The Gemini API key is invalid or does not have permission. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
      expect(parseGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' }).code).toBe(
        'RATE_LIMIT_EXCEEDED'
      );
      expect(
        parseGeminiError({
          status: 503,
          message: '{"error":{"message":"This model is currently experiencing high demand."}}',
        })
      ).toEqual({
        status: 503,
        code: 'AI_TEMPORARILY_BUSY',
        message:
          'The AI service is experiencing high traffic right now. Please wait a few seconds and click the button again.',
      });
      expect(parseGeminiError({ status: 404, message: 'NOT_FOUND' }).status).toBe(404);
      expect(parseGeminiError(new Error('Network glitch')).code).toBe('GEMINI_UPSTREAM_ERROR');
    });

    it('identifies transient vs non-transient failures accurately', () => {
      expect(isTransientError({ status: 503, message: 'UNAVAILABLE' })).toBe(true);
      expect(isTransientError({ status: 429, message: 'RESOURCE_EXHAUSTED' })).toBe(true);
      expect(isTransientError({ status: 403, message: 'PERMISSION_DENIED' })).toBe(false);
    });
  });

  describe('getGeminiClient', () => {
    it('throws 503 API_KEY_MISSING when key is absent or placeholder without exposing secret', () => {
      delete process.env.GEMINI_API_KEY;
      expect(() => getGeminiClient()).toThrow(/not set up on the server/i);

      process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
      expect(() => getGeminiClient()).toThrow(/not set up on the server/i);
    });

    it('returns configured GoogleGenAI instance when a non-placeholder key exists', () => {
      process.env.GEMINI_API_KEY = 'AIza-unit-test-dummy-key';
      const client = getGeminiClient();
      expect(client).toBeDefined();
      expect(typeof client.models.generateContent).toBe('function');
    });
  });

  describe('generateWithResilience', () => {
    it('returns primary model result when primary succeeds', async () => {
      const runner = vi.fn().mockResolvedValue({ text: 'primary-ok' });
      const res = await generateWithResilience(runner, 0);

      expect(res.modelUsed).toBe(PRIMARY_MODEL_ID);
      expect(res.data).toEqual({ text: 'primary-ok' });
      expect(runner).toHaveBeenCalledTimes(1);
    });

    it('falls back to flash-lite model on transient 503 or timeout errors', async () => {
      const runner = vi
        .fn()
        .mockRejectedValueOnce(Object.assign(new Error('UNAVAILABLE'), { status: 503 }))
        .mockResolvedValueOnce({ text: 'fallback-ok' });

      const res = await generateWithResilience(runner, 0);

      expect(res.modelUsed).toBe(FALLBACK_MODEL_ID);
      expect(res.data).toEqual({ text: 'fallback-ok' });
      expect(runner).toHaveBeenCalledTimes(2);
      expect(runner.mock.calls[1][0]).toBe(FALLBACK_MODEL_ID);
    });

    it('retries fallback once after transient failure and succeeds on second fallback try', async () => {
      const timeoutErr = new Error('The operation was aborted due to timeout');
      timeoutErr.name = 'TimeoutError';

      const runner = vi
        .fn()
        .mockRejectedValueOnce(timeoutErr)
        .mockRejectedValueOnce(Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 }))
        .mockResolvedValueOnce({ text: 'fallback-retry-ok' });

      const res = await generateWithResilience(runner, 0);

      expect(res.modelUsed).toBe(FALLBACK_MODEL_ID);
      expect(res.data).toEqual({ text: 'fallback-retry-ok' });
      expect(runner).toHaveBeenCalledTimes(3);
    });

    it('rethrows non-transient 403 permission error immediately without fallback calls', async () => {
      const runner = vi
        .fn()
        .mockRejectedValueOnce(Object.assign(new Error('PERMISSION_DENIED'), { status: 403 }));

      await expect(generateWithResilience(runner, 0)).rejects.toThrow('PERMISSION_DENIED');
      expect(runner).toHaveBeenCalledTimes(1);
    });
  });
});
