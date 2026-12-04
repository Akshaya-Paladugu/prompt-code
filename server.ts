import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel, type GenerateContentParameters } from '@google/genai';
import type {
  AgentMessage,
  CareerAnalysisResult,
  NextBestMove,
  ProjectStatus,
  StudentProfile,
} from './src/types/career.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PORT = Number(process.env.PORT || 3000);
export const PRIMARY_MODEL_ID = 'gemini-4-hydrogen';
export const FALLBACK_MODEL_ID = 'gemini-3.1-flash-lite';

export interface GeminiClientLike {
  models: {
    generateContent: (params: GenerateContentParameters) => Promise<{ text?: string }>;
  };
}

export interface ApiAppOptions {
  getAiClient?: () => GeminiClientLike;
  fallbackDelayMs?: number;
}

export function getGeminiClient(): GeminiClientLike {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'Your Gemini API key is not set up on the server yet. Please add GEMINI_API_KEY in Settings > Secrets.'
    );
    (err as Error & { statusCode?: number; code?: string }).statusCode = 503;
    (err as Error & { statusCode?: number; code?: string }).code = 'API_KEY_MISSING';
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function sanitizeText(value: unknown, maxLen = 400): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function sanitizeStringArray(value: unknown, maxItems = 15, maxLen = 80): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => sanitizeText(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function validateStudentProfile(raw: unknown): StudentProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const name = sanitizeText(obj.name, 80);
  const education = sanitizeText(obj.education, 100);
  const branch = sanitizeText(obj.branch, 120);
  const year = sanitizeText(obj.year, 60);
  const preferredCareer = sanitizeText(obj.preferredCareer, 120);
  const experience = sanitizeText(obj.experience, 800);
  const careerPurpose = sanitizeText(obj.careerPurpose, 500);
  const dailyHours = Number(obj.dailyHours);

  if (!name || !education || !branch || !year || !preferredCareer) {
    return null;
  }

  const existingSkills = Array.isArray(obj.existingSkills)
    ? obj.existingSkills
        .map((s) => {
          if (!s || typeof s !== 'object') return null;
          const item = s as Record<string, unknown>;
          const skillName = sanitizeText(item.name, 60);
          const level = item.level === 'Advanced' || item.level === 'Intermediate' ? item.level : 'Beginner';
          if (!skillName) return null;
          return { name: skillName, level };
        })
        .filter((item): item is { name: string; level: 'Beginner' | 'Intermediate' | 'Advanced' } => item !== null)
        .slice(0, 20)
    : [];

  return {
    id: sanitizeText(obj.id, 64) || `student-${Date.now()}`,
    name,
    education,
    branch,
    year,
    interests: sanitizeStringArray(obj.interests, 15, 60),
    existingSkills,
    preferredCareer,
    experience,
    strengths: sanitizeStringArray(obj.strengths, 10, 100),
    weaknesses: sanitizeStringArray(obj.weaknesses, 10, 100),
    dailyHours: Number.isFinite(dailyHours) ? Math.min(Math.max(dailyHours, 0.5), 12) : 2,
    careerPurpose,
  };
}

export function clampScore(value: unknown, fallback = 50): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function extractReadableErrorMessage(rawMessage: string): string {
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: { message?: string }; message?: string };
      if (parsed?.error?.message) return parsed.error.message;
      if (parsed?.message) return parsed.message;
    } catch {
      // Fall through to rawMessage
    }
  }
  return trimmed;
}

export function parseGeminiError(error: unknown): { status: number; code: string; message: string } {
  const errObj = error as { status?: number; statusCode?: number; code?: string; message?: string };
  const rawMsg = errObj?.message || 'Could not reach the AI service right now.';
  const cleanMsg = extractReadableErrorMessage(rawMsg);

  if (errObj?.code === 'API_KEY_MISSING') {
    return { status: 503, code: 'API_KEY_MISSING', message: cleanMsg };
  }
  if (errObj?.code === 'INVALID_AI_RESPONSE') {
    return {
      status: 502,
      code: 'INVALID_AI_RESPONSE',
      message: cleanMsg || 'The AI service sent back an incomplete answer. Please try again.',
    };
  }
  if (
    rawMsg.includes('API_KEY_INVALID') ||
    rawMsg.includes('PERMISSION_DENIED') ||
    errObj?.status === 400 ||
    errObj?.status === 403
  ) {
    return {
      status: errObj?.status === 403 ? 403 : 400,
      code: 'API_KEY_INVALID',
      message: 'The Gemini API key is invalid or does not have permission. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED') || errObj?.status === 429) {
    return {
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'The AI service is busy because the request limit was reached. Please wait a few seconds and try again.',
    };
  }
  if (
    rawMsg.includes('UNAVAILABLE') ||
    rawMsg.includes('high demand') ||
    errObj?.status === 503 ||
    errObj?.statusCode === 503
  ) {
    return {
      status: 503,
      code: 'AI_TEMPORARILY_BUSY',
      message: 'The AI service is experiencing high traffic right now. Please wait a few seconds and click the button again.',
    };
  }
  if (rawMsg.includes('NOT_FOUND') || errObj?.status === 404) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'The selected AI model could not be found. Please check your server configuration.',
    };
  }
  return {
    status: 502,
    code: 'GEMINI_UPSTREAM_ERROR',
    message: cleanMsg || 'Something went wrong while talking to Gemini AI. Please try again.',
  };
}

export function isTransientError(error: unknown): boolean {
  const parsed = parseGeminiError(error);
  return parsed.status === 503 || parsed.status === 429 || parsed.status === 502;
}

export async function generateWithResilience<T>(
  runner: (modelId: string, configExtra: { thinkingConfig?: { thinkingLevel: ThinkingLevel }; abortSignal: AbortSignal }) => Promise<T>,
  fallbackDelayMs = 750
): Promise<{ data: T; modelUsed: string }> {
  // Try primary model (gemini-4-hydrogen) with an 18s timeout; if busy/stalled, fall back immediately
  try {
    const data = await runner(PRIMARY_MODEL_ID, {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      abortSignal: AbortSignal.timeout(18000),
    });
    return { data, modelUsed: PRIMARY_MODEL_ID };
  } catch (err) {
    const msg = (err as Error)?.message || '';
    const isAbort = (err as Error)?.name === 'TimeoutError' || (err as Error)?.name === 'AbortError' || msg.includes('aborted');
    if (!isAbort && !isTransientError(err)) {
      throw err;
    }
  }

  // Fallback to fast model (gemini-3.1-flash-lite)
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const data = await runner(FALLBACK_MODEL_ID, {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        abortSignal: AbortSignal.timeout(45000),
      });
      return { data, modelUsed: FALLBACK_MODEL_ID };
    } catch (fallbackErr) {
      if (!isTransientError(fallbackErr) || attempt === 2) {
        throw fallbackErr;
      }
      if (fallbackDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, fallbackDelayMs));
      }
    }
  }

  throw new Error('The AI service is temporarily busy. Please try again in a moment.');
}

function createInvalidAiResponseError(message: string): Error {
  const err = new Error(message);
  (err as Error & { code?: string }).code = 'INVALID_AI_RESPONSE';
  return err;
}

function parseJsonObjectSafe(rawText: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw createInvalidAiResponseError('The AI service sent back an unexpected answer format. Please try again.');
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if ((err as { code?: string })?.code === 'INVALID_AI_RESPONSE') {
      throw err;
    }
    throw createInvalidAiResponseError('The AI service sent back an unreadable response. Please try again.');
  }
}

const analysisResponseSchema = {
  type: Type.OBJECT,
  properties: {
    profileDigest: { type: Type.STRING },
    readinessScore: { type: Type.INTEGER },
    readinessBreakdown: {
      type: Type.OBJECT,
      properties: {
        technicalDepth: { type: Type.INTEGER },
        practicalBuild: { type: Type.INTEGER },
        marketAlignment: { type: Type.INTEGER },
      },
      required: ['technicalDepth', 'practicalBuild', 'marketAlignment'],
    },
    currentAbilitySummary: { type: Type.STRING },
    careerPaths: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          matchScore: { type: Type.INTEGER },
          whyItMatches: { type: Type.STRING },
          coreFocus: { type: Type.STRING },
          targetRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
          marketDemand: { type: Type.STRING },
        },
        required: ['title', 'matchScore', 'whyItMatches', 'coreFocus', 'targetRoles', 'marketDemand'],
      },
    },
    skillGaps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          skill: { type: Type.STRING },
          category: { type: Type.STRING },
          currentLevel: { type: Type.INTEGER },
          requiredLevel: { type: Type.INTEGER },
          tier: { type: Type.STRING },
          priority: { type: Type.STRING },
          gapExplanation: { type: Type.STRING },
          careerImportance: { type: Type.STRING },
        },
        required: [
          'skill',
          'category',
          'currentLevel',
          'requiredLevel',
          'tier',
          'priority',
          'gapExplanation',
          'careerImportance',
        ],
      },
    },
    learningPriorities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          rank: { type: Type.INTEGER },
          skill: { type: Type.STRING },
          reason: { type: Type.STRING },
          targetTier: { type: Type.STRING },
        },
        required: ['rank', 'skill', 'reason', 'targetTier'],
      },
    },
    weeklyMilestones: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          week: { type: Type.INTEGER },
          theme: { type: Type.STRING },
          outcome: { type: Type.STRING },
          deliverable: { type: Type.STRING },
        },
        required: ['week', 'theme', 'outcome', 'deliverable'],
      },
    },
    roadmapTasks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          day: { type: Type.INTEGER },
          week: { type: Type.INTEGER },
          title: { type: Type.STRING },
          skillTargeted: { type: Type.STRING },
          practicalExercise: { type: Type.STRING },
          resourceTitle: { type: Type.STRING },
          resourceType: { type: Type.STRING },
          estimatedMinutes: { type: Type.INTEGER },
        },
        required: [
          'id',
          'day',
          'week',
          'title',
          'skillTargeted',
          'practicalExercise',
          'resourceTitle',
          'resourceType',
          'estimatedMinutes',
        ],
      },
    },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          difficulty: { type: Type.STRING },
          estimatedHours: { type: Type.INTEGER },
          objective: { type: Type.STRING },
          skillsClosed: { type: Type.ARRAY, items: { type: Type.STRING } },
          technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
          implementationSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
          githubShowcaseGuide: {
            type: Type.OBJECT,
            properties: {
              repoName: { type: Type.STRING },
              readmeHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
              demoIdea: { type: Type.STRING },
              recruiterHook: { type: Type.STRING },
            },
            required: ['repoName', 'readmeHighlights', 'demoIdea', 'recruiterHook'],
          },
        },
        required: [
          'id',
          'title',
          'difficulty',
          'estimatedHours',
          'objective',
          'skillsClosed',
          'technologies',
          'implementationSteps',
          'githubShowcaseGuide',
        ],
      },
    },
    nextBestMove: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        actionType: { type: Type.STRING },
        rationale: { type: Type.STRING },
        concreteStep: { type: Type.STRING },
        expectedImpact: { type: Type.STRING },
        estimatedTime: { type: Type.STRING },
        targetTab: { type: Type.STRING },
        readinessGainEstimate: { type: Type.INTEGER },
        triggerContext: { type: Type.STRING },
      },
      required: [
        'title',
        'actionType',
        'rationale',
        'concreteStep',
        'expectedImpact',
        'estimatedTime',
        'targetTab',
        'readinessGainEstimate',
        'triggerContext',
      ],
    },
  },
  required: [
    'profileDigest',
    'readinessScore',
    'readinessBreakdown',
    'currentAbilitySummary',
    'careerPaths',
    'skillGaps',
    'learningPriorities',
    'weeklyMilestones',
    'roadmapTasks',
    'projects',
    'nextBestMove',
  ],
};

const nextMoveResponseSchema = {
  type: Type.OBJECT,
  properties: {
    updatedReadinessScore: { type: Type.INTEGER },
    updatedBreakdown: {
      type: Type.OBJECT,
      properties: {
        technicalDepth: { type: Type.INTEGER },
        practicalBuild: { type: Type.INTEGER },
        marketAlignment: { type: Type.INTEGER },
      },
      required: ['technicalDepth', 'practicalBuild', 'marketAlignment'],
    },
    adjustedSkillLevels: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          skill: { type: Type.STRING },
          currentLevel: { type: Type.INTEGER },
        },
        required: ['skill', 'currentLevel'],
      },
    },
    nextBestMove: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        actionType: { type: Type.STRING },
        rationale: { type: Type.STRING },
        concreteStep: { type: Type.STRING },
        expectedImpact: { type: Type.STRING },
        estimatedTime: { type: Type.STRING },
        targetTab: { type: Type.STRING },
        readinessGainEstimate: { type: Type.INTEGER },
        triggerContext: { type: Type.STRING },
      },
      required: [
        'title',
        'actionType',
        'rationale',
        'concreteStep',
        'expectedImpact',
        'estimatedTime',
        'targetTab',
        'readinessGainEstimate',
        'triggerContext',
      ],
    },
  },
  required: ['updatedReadinessScore', 'updatedBreakdown', 'adjustedSkillLevels', 'nextBestMove'],
};

export function createApiApp(options: ApiAppOptions = {}) {
  const getAiClient = options.getAiClient || getGeminiClient;
  const fallbackDelayMs = options.fallbackDelayMs ?? 750;
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const configured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    res.json({
      status: 'ok',
      geminiConfigured: configured,
      model: PRIMARY_MODEL_ID,
    });
  });

  // 1. Full Career Detection, Skill-Gap Analysis, 30-Day Plan, Projects & What Should I Do Next
  app.post('/api/career/analyze', async (req, res) => {
    const profile = validateStudentProfile(req.body?.profile);
    if (!profile) {
      res.status(400).json({
        code: 'INVALID_PROFILE',
        message: 'Please fill in your name, course, branch, year, and the career you want to explore.',
      });
      return;
    }

    try {
      const ai = getAiClient();
      const prompt = `You are a friendly, helpful teacher and career mentor talking directly to a college student in SIMPLE, CLEAR, EVERYDAY ENGLISH.
Avoid complicated corporate or technical jargon. Use short, clear sentences.
Instead of saying "Your technical competency requires further development", say things like "You are off to a good start, and learning backend basics next will help a lot."

Analyze this student's profile and create a personalized career plan:

STUDENT DETAILS:
- Name: ${profile.name}
- Course & Branch: ${profile.education} (${profile.branch}, ${profile.year})
- Career They Want to Explore: ${profile.preferredCareer}
- Why They Want This Career: ${profile.careerPurpose || 'Wants to build useful skills and get a good job or internship'}
- Subjects & Topics They Enjoy: ${profile.interests.join(', ') || 'Technology and problem solving'}
- Skills They Already Know: ${
        profile.existingSkills.map((s) => `${s.name} (${s.level})`).join(', ') || 'Basic college subjects'
      }
- What They Have Built or Done So Far: ${profile.experience || 'Just starting out with college classes'}
- What They Are Good At: ${profile.strengths.join(', ') || 'Willing to learn'}
- What They Find Hard: ${profile.weaknesses.join(', ') || 'Needs a clear step-by-step plan'}
- Daily Study Time Available: ${profile.dailyHours} hours/day

RULES FOR YOUR OUTPUT:
1. Keep every sentence simple, warm, practical, and easy for a 2nd-year college student to understand. Speak directly to ${profile.name} using "you" and "your".
2. Personalize everything specifically to ${profile.name}'s branch (${profile.branch}), ${profile.year}, existing skills, and daily study time (${profile.dailyHours} hours/day). Never give generic one-size-fits-all advice.
3. careerPaths: Exactly 3 good career options ranked by matchScore (0-100). Explain in plain English why each career fits ${profile.name}. marketDemand must be "High", "Very High", or "Emerging".
4. skillGaps: Exactly 7 important skills needed for their #1 career match. Set currentLevel (0-100) honestly based on what they already know, and requiredLevel (65-95). tier must be "Beginner", "Intermediate", or "Advanced". priority must be "Critical", "High", or "Medium". Explain gapExplanation and careerImportance in simple, encouraging English.
5. learningPriorities: Top 3 skills to focus on first (rank 1 to 3) with plain-English reasons.
6. 30-Day Learning Plan:
   - weeklyMilestones: Exactly 4 weekly goals (week 1 to 4) written clearly.
   - roadmapTasks: Exactly 30 daily tasks (day 1 to 30; week 1 = days 1-7, week 2 = days 8-14, week 3 = days 15-22, week 4 = days 23-30).
   - Keep each daily task under ${Math.round(profile.dailyHours * 60)} minutes so it fits their ${profile.dailyHours} hours/day schedule.
   - resourceType must be "Documentation", "Interactive Lab", "Project Build", "Video / Lecture", or "Practice Set".
   - id must be "day-1" through "day-30".
   - Make practicalExercise short, concrete, and easy to follow.
7. projects: Exactly 3 doable projects (one "Beginner", one "Intermediate", one "Stretch") that help practice their missing skills. Write simple step-by-step implementationSteps (4 steps each) and clear githubShowcaseGuide (repoName in lowercase-with-dashes, 3 simple readmeHighlights, easy demoIdea, and recruiterHook explaining why companies like this project).
8. nextBestMove: One clear, small next step ${profile.name} can do right now. actionType must be "Learn", "Build", "Showcase", or "Review". targetTab must be "overview", "learn", "build", or "agent".`;

      const { data: response } = await generateWithResilience(
        (modelId, configExtra) =>
          ai.models.generateContent({
            model: modelId,
            contents: prompt + '\nKeep each daily practicalExercise concise (1 short sentence under 18 words) so the plan loads fast.',
            config: {
              systemInstruction:
                'You are CareerOS, a friendly teacher and personal career guide for college students. Always explain things in simple, everyday English with short sentences and small practical steps. Return valid JSON matching the schema.',
              responseMimeType: 'application/json',
              responseSchema: analysisResponseSchema,
              ...configExtra,
            },
          }),
        fallbackDelayMs
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw createInvalidAiResponseError('The AI service sent back an empty reply. Please try again.');
      }

      const rawObj = parseJsonObjectSafe(rawText);
      const parsed = rawObj as unknown as Omit<CareerAnalysisResult, 'source' | 'generatedAt'>;
      if (
        !Array.isArray(parsed.careerPaths) ||
        parsed.careerPaths.length === 0 ||
        !Array.isArray(parsed.skillGaps) ||
        !Array.isArray(parsed.roadmapTasks)
      ) {
        throw createInvalidAiResponseError(
          'The AI service sent back an incomplete career plan. Please try again.'
        );
      }
      const nowIso = new Date().toISOString();

      const result: CareerAnalysisResult = {
        ...parsed,
        profileDigest: parsed.profileDigest || `${profile.year} ${profile.branch} student aiming for ${profile.preferredCareer}`,
        currentAbilitySummary:
          parsed.currentAbilitySummary || 'You are building your core skills step by step.',
        readinessScore: clampScore(parsed.readinessScore, 45),
        readinessBreakdown: {
          technicalDepth: clampScore(parsed.readinessBreakdown?.technicalDepth, 45),
          practicalBuild: clampScore(parsed.readinessBreakdown?.practicalBuild, 40),
          marketAlignment: clampScore(parsed.readinessBreakdown?.marketAlignment, 45),
        },
        careerPaths: parsed.careerPaths.slice(0, 3).map((cp) => ({
          ...cp,
          matchScore: clampScore(cp.matchScore, 75),
          targetRoles: Array.isArray(cp.targetRoles) ? cp.targetRoles : [],
        })),
        skillGaps: parsed.skillGaps.slice(0, 8).map((sg) => ({
          ...sg,
          currentLevel: clampScore(sg.currentLevel, 25),
          requiredLevel: clampScore(sg.requiredLevel, 75),
        })),
        learningPriorities: Array.isArray(parsed.learningPriorities) ? parsed.learningPriorities : [],
        weeklyMilestones: Array.isArray(parsed.weeklyMilestones) ? parsed.weeklyMilestones : [],
        roadmapTasks: parsed.roadmapTasks,
        projects: Array.isArray(parsed.projects) ? parsed.projects : [],
        source: 'gemini',
        generatedAt: nowIso,
        nextBestMove: {
          title: parsed.nextBestMove?.title || 'Start Day 1 of your learning plan',
          actionType: parsed.nextBestMove?.actionType || 'Learn',
          rationale:
            parsed.nextBestMove?.rationale || 'Starting small today builds steady momentum.',
          concreteStep:
            parsed.nextBestMove?.concreteStep || 'Open My 30-Day Learning Plan and complete Day 1.',
          expectedImpact:
            parsed.nextBestMove?.expectedImpact || 'Improves your core skills for your goal.',
          estimatedTime: parsed.nextBestMove?.estimatedTime || '1 hour',
          targetTab: parsed.nextBestMove?.targetTab || 'learn',
          readinessGainEstimate: clampScore(parsed.nextBestMove?.readinessGainEstimate, 5),
          triggerContext: parsed.nextBestMove?.triggerContext || 'New CareerOS plan · 0/30 days done',
          generatedAt: nowIso,
        },
      };

      res.json(result);
    } catch (error) {
      const parsedErr = parseGeminiError(error);
      res.status(parsedErr.status).json({
        code: parsedErr.code,
        message: parsedErr.message,
      });
    }
  });

  // 2. Dynamic "What Should I Do Next?" Re-evaluation Engine
  app.post('/api/career/next-move', async (req, res) => {
    const profile = validateStudentProfile(req.body?.profile);
    const analysis = req.body?.analysis as CareerAnalysisResult | undefined;
    const completedTaskIds = Array.isArray(req.body?.completedTaskIds)
      ? (req.body.completedTaskIds as string[]).filter((x) => typeof x === 'string').slice(0, 60)
      : [];
    const projectStatuses =
      req.body?.projectStatuses && typeof req.body.projectStatuses === 'object'
        ? (req.body.projectStatuses as Record<string, ProjectStatus>)
        : {};
    const triggerReason = sanitizeText(req.body?.triggerReason, 160) || 'Student updated their progress';

    if (!profile || !analysis || !Array.isArray(analysis.roadmapTasks)) {
      res.status(400).json({
        code: 'INVALID_PAYLOAD',
        message: 'Please load or create a student profile before updating your learning plan.',
      });
      return;
    }

    try {
      const ai = getAiClient();
      const boundedTasks = analysis.roadmapTasks.slice(0, 35);
      const boundedGaps = (analysis.skillGaps || []).slice(0, 10);
      const boundedProjects = (analysis.projects || []).slice(0, 5);

      const completedTasks = boundedTasks.filter((t) => completedTaskIds.includes(t.id));
      const pendingTasks = boundedTasks.filter((t) => !completedTaskIds.includes(t.id));
      const projectSummary = boundedProjects.map(
        (p) => `${sanitizeText(p.title, 80)} [${projectStatuses[p.id] || 'Not Started'}]`
      );

      const prompt = `Look at ${profile.name}'s latest learning progress and tell them in SIMPLE, ENCOURAGING ENGLISH what they should do next.

STUDENT: ${profile.name} (${profile.year} ${profile.branch} -> Goal: ${profile.preferredCareer})
DAILY TIME: ${profile.dailyHours} hrs/day
WHAT CHANGED: ${triggerReason}

SKILLS TO IMPROVE:
${boundedGaps.map((g) => `- ${sanitizeText(g.skill, 50)}: currently ${g.currentLevel}%, goal ${g.requiredLevel}% (${g.priority})`).join('\n')}

COMPLETED TASKS (${completedTasks.length} of ${boundedTasks.length}):
${completedTasks.slice(-10).map((t) => `Day ${t.day}: ${sanitizeText(t.title, 70)} [${sanitizeText(t.skillTargeted, 40)}]`).join('\n') || 'None yet'}

NEXT PENDING TASKS:
${pendingTasks.slice(0, 5).map((t) => `Day ${t.day}: ${sanitizeText(t.title, 70)} [${sanitizeText(t.skillTargeted, 40)}] (${t.estimatedMinutes}m)`).join('\n') || 'All 30 days completed!'}

PROJECT PROGRESS:
${projectSummary.join('\n')}

INSTRUCTIONS:
1. Speak like a helpful teacher in simple, clear English.
2. Update updatedReadinessScore (0-100) and updatedBreakdown (technicalDepth, practicalBuild, marketAlignment) fairly based on what ${profile.name} finished.
3. Update adjustedSkillLevels for the skills above to reflect completed tasks or projects.
4. Give ONE clear, easy-to-follow next step in nextBestMove that matches what ${profile.name} just completed.
5. Set triggerContext simply, like "${completedTasks.length}/30 days done · ${Object.values(projectStatuses).filter((s) => s === 'Shipped').length} projects finished".
6. actionType must be "Learn", "Build", "Showcase", or "Review". targetTab must be "overview", "learn", "build", or "agent".`;

      const { data: response } = await generateWithResilience(
        (modelId, configExtra) =>
          ai.models.generateContent({
            model: modelId,
            contents: prompt,
            config: {
              systemInstruction:
                'You are a friendly teacher inside CareerOS. Update readiness scores and recommend the single best next small step in simple, clear English.',
              responseMimeType: 'application/json',
              responseSchema: nextMoveResponseSchema,
              ...configExtra,
            },
          }),
        fallbackDelayMs
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw createInvalidAiResponseError('The AI service sent back an empty reply. Please try again.');
      }

      const parsed = parseJsonObjectSafe(rawText) as {
        updatedReadinessScore?: number;
        updatedBreakdown?: { technicalDepth?: number; practicalBuild?: number; marketAlignment?: number };
        adjustedSkillLevels?: Array<{ skill: string; currentLevel: number }>;
        nextBestMove?: Omit<NextBestMove, 'generatedAt'>;
      };

      if (!parsed.nextBestMove || typeof parsed.nextBestMove !== 'object') {
        throw createInvalidAiResponseError(
          'The AI service sent back an incomplete update. Please try again.'
        );
      }

      const nowIso = new Date().toISOString();
      res.json({
        updatedReadinessScore: clampScore(parsed.updatedReadinessScore, analysis.readinessScore),
        updatedBreakdown: {
          technicalDepth: clampScore(parsed.updatedBreakdown?.technicalDepth, analysis.readinessBreakdown?.technicalDepth ?? 50),
          practicalBuild: clampScore(parsed.updatedBreakdown?.practicalBuild, analysis.readinessBreakdown?.practicalBuild ?? 45),
          marketAlignment: clampScore(parsed.updatedBreakdown?.marketAlignment, analysis.readinessBreakdown?.marketAlignment ?? 50),
        },
        adjustedSkillLevels: Array.isArray(parsed.adjustedSkillLevels)
          ? parsed.adjustedSkillLevels.map((item) => ({
              skill: item.skill,
              currentLevel: clampScore(item.currentLevel, 30),
            }))
          : [],
        nextBestMove: {
          ...parsed.nextBestMove,
          generatedAt: nowIso,
        },
        generatedAt: nowIso,
      });
    } catch (error) {
      const parsedErr = parseGeminiError(error);
      res.status(parsedErr.status).json({
        code: parsedErr.code,
        message: parsedErr.message,
      });
    }
  });

  // 3. Context-Aware Personal AI Career Guide
  app.post('/api/career/agent', async (req, res) => {
    const profile = validateStudentProfile(req.body?.profile);
    const analysis = req.body?.analysis as CareerAnalysisResult | undefined;
    const completedTaskIds = Array.isArray(req.body?.completedTaskIds)
      ? (req.body.completedTaskIds as string[]).filter((x) => typeof x === 'string').slice(0, 60)
      : [];
    const projectStatuses =
      req.body?.projectStatuses && typeof req.body.projectStatuses === 'object'
        ? (req.body.projectStatuses as Record<string, ProjectStatus>)
        : {};
    const history = Array.isArray(req.body?.history)
      ? (req.body.history as AgentMessage[]).slice(-8)
      : [];
    const question = sanitizeText(req.body?.question, 1500);

    if (!profile || !analysis || !Array.isArray(analysis.roadmapTasks) || !question) {
      res.status(400).json({
        code: 'INVALID_AGENT_REQUEST',
        message: 'Please enter a question and make sure your profile is loaded.',
      });
      return;
    }

    try {
      const ai = getAiClient();
      const boundedTasks = analysis.roadmapTasks.slice(0, 35);
      const boundedGaps = (analysis.skillGaps || []).slice(0, 10);
      const boundedProjects = (analysis.projects || []).slice(0, 5);

      const completedTasks = boundedTasks.filter((t) => completedTaskIds.includes(t.id));
      const nextPending = boundedTasks.filter((t) => !completedTaskIds.includes(t.id)).slice(0, 3);
      const topGaps = [...boundedGaps]
        .sort((a, b) => b.requiredLevel - b.currentLevel - (a.requiredLevel - a.currentLevel))
        .slice(0, 4);

      const systemContext = `You are ${profile.name}'s friendly AI Career Guide inside CareerOS.
Speak like a kind, practical college teacher or senior mentor.
Use SIMPLE, CLEAR, EASY ENGLISH. Avoid complicated words, academic jargon, and long paragraphs.

WHAT YOU KNOW ABOUT ${profile.name.toUpperCase()}:
- Studying: ${profile.year} in ${profile.branch} (${profile.education})
- Career Goal: ${profile.preferredCareer} (${profile.careerPurpose || 'Looking to grow skills and land opportunities'})
- Daily Study Time: ${profile.dailyHours} hours/day
- Good At: ${profile.strengths.join(', ') || 'Willing to learn'}
- Needs Help With: ${profile.weaknesses.join(', ') || 'Needs clear steps'}
- How Ready They Are: ${analysis.readinessScore}/100
- Best Career Match: ${analysis.careerPaths?.[0]?.title || profile.preferredCareer} (${analysis.careerPaths?.[0]?.matchScore || 80}% match)
- Biggest Skills to Learn: ${topGaps.map((g) => `${g.skill} (now ${g.currentLevel}%, goal ${g.requiredLevel}%)`).join('; ')}
- 30-Day Learning Plan Progress: ${completedTasks.length} of ${boundedTasks.length} days done.
- Recently Finished: ${completedTasks.slice(-4).map((t) => `Day ${t.day}: ${t.title}`).join(', ') || 'Nothing checked off yet'}
- Up Next: ${nextPending.map((t) => `Day ${t.day}: ${t.title}`).join(', ') || 'All 30 days complete'}
- Projects: ${boundedProjects.map((p) => `${p.title} (${projectStatuses[p.id] || 'Not Started'})`).join('; ')}
- Current Next Step: ${analysis.nextBestMove?.title || ''} — ${analysis.nextBestMove?.concreteStep || ''}

HOW TO REPLY:
1. Keep sentences short and easy to read.
2. Mention ${profile.name}'s actual skills, days, or projects from above so your advice feels personal.
3. Give small, clear action steps using simple bullet points.
4. End with one quick thing ${profile.name} can do today.`;

      const contents = [
        ...history.map((msg) => ({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: sanitizeText(msg.content, 1500) }],
        })),
        {
          role: 'user',
          parts: [{ text: question }],
        },
      ];

      const { data: response } = await generateWithResilience(
        (modelId, configExtra) =>
          ai.models.generateContent({
            model: modelId,
            contents,
            config: {
              systemInstruction: systemContext,
              ...configExtra,
            },
          }),
        fallbackDelayMs
      );

      const reply = (response.text ?? '').trim();
      if (!reply) {
        throw createInvalidAiResponseError('The AI guide sent back an empty reply. Please try asking again.');
      }

      res.json({
        reply,
        source: 'gemini',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      const parsedErr = parseGeminiError(error);
      res.status(parsedErr.status).json({
        code: parsedErr.code,
        message: parsedErr.message,
      });
    }
  });

  return app;
}

export async function startServer() {
  const app = createApiApp();

  if (process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist', 'index.html'))) {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  return app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerOS server listening on http://0.0.0.0:${PORT}`);
  });
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution && process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    console.error('Failed to start CareerOS server:', err);
    process.exit(1);
  });
}
