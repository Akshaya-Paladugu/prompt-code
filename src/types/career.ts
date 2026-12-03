export type SkillTier = 'Beginner' | 'Intermediate' | 'Advanced';

export interface StudentSkillInput {
  name: string;
  level: SkillTier;
}

export interface StudentProfile {
  id: string;
  name: string;
  education: string;
  branch: string;
  year: string;
  interests: string[];
  existingSkills: StudentSkillInput[];
  preferredCareer: string;
  experience: string;
  strengths: string[];
  weaknesses: string[];
  dailyHours: number;
  careerPurpose: string;
}

export interface CareerPathRecommendation {
  title: string;
  matchScore: number;
  whyItMatches: string;
  coreFocus: string;
  targetRoles: string[];
  marketDemand: 'High' | 'Very High' | 'Emerging';
}

export interface SkillGapItem {
  skill: string;
  category: string;
  currentLevel: number;
  requiredLevel: number;
  tier: SkillTier;
  priority: 'Critical' | 'High' | 'Medium';
  gapExplanation: string;
  careerImportance: string;
}

export interface RoadmapDayTask {
  id: string;
  day: number;
  week: number;
  title: string;
  skillTargeted: string;
  practicalExercise: string;
  resourceTitle: string;
  resourceType: 'Documentation' | 'Interactive Lab' | 'Project Build' | 'Video / Lecture' | 'Practice Set';
  estimatedMinutes: number;
}

export interface WeeklyMilestone {
  week: number;
  theme: string;
  outcome: string;
  deliverable: string;
}

export interface GitHubShowcaseGuide {
  repoName: string;
  readmeHighlights: string[];
  demoIdea: string;
  recruiterHook: string;
}

export interface ProjectRecommendation {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Stretch';
  estimatedHours: number;
  objective: string;
  skillsClosed: string[];
  technologies: string[];
  implementationSteps: string[];
  githubShowcaseGuide: GitHubShowcaseGuide;
}

export interface NextBestMove {
  title: string;
  actionType: 'Learn' | 'Build' | 'Showcase' | 'Review';
  rationale: string;
  concreteStep: string;
  expectedImpact: string;
  estimatedTime: string;
  targetTab: 'overview' | 'learn' | 'build' | 'agent';
  readinessGainEstimate: number;
  generatedAt: string;
  triggerContext: string;
}

export interface CareerAnalysisResult {
  source: 'sample' | 'gemini';
  generatedAt: string;
  profileDigest: string;
  readinessScore: number;
  readinessBreakdown: {
    technicalDepth: number;
    practicalBuild: number;
    marketAlignment: number;
  };
  currentAbilitySummary: string;
  careerPaths: CareerPathRecommendation[];
  skillGaps: SkillGapItem[];
  learningPriorities: Array<{
    rank: number;
    skill: string;
    reason: string;
    targetTier: string;
  }>;
  weeklyMilestones: WeeklyMilestone[];
  roadmapTasks: RoadmapDayTask[];
  projects: ProjectRecommendation[];
  nextBestMove: NextBestMove;
}

export type ProjectStatus = 'Not Started' | 'In Progress' | 'Shipped';

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  source?: 'sample' | 'gemini';
}

export interface CareerOSWorkspaceState {
  profile: StudentProfile;
  analysis: CareerAnalysisResult;
  completedTaskIds: string[];
  projectStatuses: Record<string, ProjectStatus>;
  agentMessages: AgentMessage[];
  pendingPlanRefresh?: boolean;
  lastUpdatedAt: string;
}

export type WorkspaceTab = 'overview' | 'learn' | 'build' | 'agent' | 'profile';
