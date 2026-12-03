import type {
  AgentMessage,
  CareerAnalysisResult,
  NextBestMove,
  ProjectStatus,
  StudentProfile,
} from '../types/career.ts';

export class CareerApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = 'UNKNOWN_ERROR', status = 500) {
    super(message);
    this.name = 'CareerApiError';
    this.code = code;
    this.status = status;
  }
}

async function handleJsonResponse<T>(res: Response): Promise<T> {
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (payload && typeof payload.message === 'string' && payload.message) ||
      `Request failed with status ${res.status}`;
    const code = (payload && typeof payload.code === 'string' && payload.code) || 'HTTP_ERROR';
    throw new CareerApiError(message, code, res.status);
  }
  return payload as T;
}

export async function checkApiHealth(): Promise<{ status: string; geminiConfigured: boolean; model: string }> {
  const res = await fetch('/api/health');
  return handleJsonResponse(res);
}

export async function runCareerAnalysis(profile: StudentProfile): Promise<CareerAnalysisResult> {
  const res = await fetch('/api/career/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile }),
  });
  return handleJsonResponse<CareerAnalysisResult>(res);
}

export interface NextMoveResponse {
  updatedReadinessScore: number;
  updatedBreakdown: {
    technicalDepth: number;
    practicalBuild: number;
    marketAlignment: number;
  };
  adjustedSkillLevels: Array<{ skill: string; currentLevel: number }>;
  nextBestMove: NextBestMove;
  generatedAt: string;
}

export async function recomputeNextBestMove(params: {
  profile: StudentProfile;
  analysis: CareerAnalysisResult;
  completedTaskIds: string[];
  projectStatuses: Record<string, ProjectStatus>;
  triggerReason: string;
}): Promise<NextMoveResponse> {
  const res = await fetch('/api/career/next-move', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return handleJsonResponse<NextMoveResponse>(res);
}

export async function askCareerAgent(params: {
  profile: StudentProfile;
  analysis: CareerAnalysisResult;
  completedTaskIds: string[];
  projectStatuses: Record<string, ProjectStatus>;
  history: AgentMessage[];
  question: string;
}): Promise<{ reply: string; source: 'gemini'; timestamp: string }> {
  const res = await fetch('/api/career/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return handleJsonResponse(res);
}
