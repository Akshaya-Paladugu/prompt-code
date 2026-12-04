import { SAMPLE_SECOND_YEAR_JOURNEY } from '../src/data/sampleJourney.ts';
import type { CareerAnalysisResult, StudentProfile } from '../src/types/career.ts';

export function buildSampleProfile(overrides: Partial<StudentProfile> = {}): StudentProfile {
  return {
    id: 'test-diya-mech',
    name: 'Diya Patel',
    education: 'B.Tech / B.E.',
    branch: 'Mechanical Engineering',
    year: '3rd Year',
    interests: ['Robotics & IoT', 'Autonomous Systems'],
    existingSkills: [
      { name: 'C++', level: 'Intermediate' },
      { name: 'Python', level: 'Beginner' },
    ],
    preferredCareer: 'Robotics Software Engineer',
    experience: 'Built a line-following Arduino robot in a college workshop.',
    strengths: ['Good at solving logic problems'],
    weaknesses: ['Needs more C++ project experience'],
    dailyHours: 2.5,
    careerPurpose: 'Build autonomous mobile robots and land an internship.',
    ...overrides,
  };
}

export function buildMockCareerAnalysis(
  overrides: Partial<CareerAnalysisResult> = {}
): CareerAnalysisResult {
  const base = structuredClone(SAMPLE_SECOND_YEAR_JOURNEY.analysis);
  return {
    ...base,
    source: 'gemini',
    generatedAt: '2026-12-03T10:00:00.000Z',
    profileDigest: '3rd-year Mechanical student learning ROS 2, C++, and robot perception.',
    readinessScore: 62,
    readinessBreakdown: {
      technicalDepth: 65,
      practicalBuild: 55,
      marketAlignment: 66,
    },
    currentAbilitySummary:
      'You already know C++ and Arduino basics, and learning ROS 2 and Linux next will unlock robotics internships.',
    careerPaths: [
      {
        title: 'Robotics Software Engineer',
        matchScore: 94,
        whyItMatches: 'Matches your Mechanical background and C++ experience.',
        coreFocus: 'Modern C++ + ROS 2 + Linux + Control Loops',
        targetRoles: ['Robotics Intern', 'Autonomy Software Engineer'],
        marketDemand: 'Very High',
      },
      {
        title: 'Embedded Systems Engineer',
        matchScore: 86,
        whyItMatches: 'Fits your hardware workshop experience and low-level coding.',
        coreFocus: 'Embedded C + RTOS + Sensors',
        targetRoles: ['Firmware Intern', 'Embedded Engineer'],
        marketDemand: 'High',
      },
      {
        title: 'Computer Vision Engineer',
        matchScore: 78,
        whyItMatches: 'Builds on Python and helps robots understand camera feeds.',
        coreFocus: 'Python + OpenCV + Path Planning',
        targetRoles: ['Perception Intern'],
        marketDemand: 'Emerging',
      },
    ],
    ...overrides,
  };
}
