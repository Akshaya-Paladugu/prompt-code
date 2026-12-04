import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { SkillTier, StudentProfile, StudentSkillInput } from '../types/career.ts';

interface DiscoveryAssessmentProps {
  initialProfile: StudentProfile;
  isSampleActive: boolean;
  isAnalyzing: boolean;
  errorMessage: string | null;
  onRunAnalysis: (profile: StudentProfile) => Promise<void>;
  onLoadSample: () => void;
  onCancel?: () => void;
}

const EDUCATION_OPTIONS = [
  'B.Tech / B.E.',
  'B.Sc Computer Science / IT',
  'BCA',
  'M.Tech / MCA',
  'Diploma in Engineering',
  'Self-Taught / Bootcamp',
];

const YEAR_OPTIONS = ['1st Year', '2nd Year', '3rd Year', 'Final Year', 'Recent Graduate'];

const SUGGESTED_INTERESTS = [
  'Web Apps',
  'AI & Chatbots',
  'Backend Servers',
  'Data Science & ML',
  'Cloud & DevOps',
  'Cybersecurity',
  'Mobile Apps',
  'Coding Tools',
  'Robotics & IoT',
];

const SUGGESTED_SKILLS = [
  'Python',
  'JavaScript',
  'TypeScript',
  'React',
  'Node.js',
  'C++',
  'Java',
  'SQL / Databases',
  'Git & GitHub',
  'HTML / CSS',
  'Data Structures',
  'Machine Learning Basics',
];

const SUGGESTED_STRENGTHS = [
  'Good at solving logic problems',
  'Learns steadily every day',
  'Patient at fixing bugs',
  'Good eye for clean design',
  'Writes clear notes',
];

const SUGGESTED_WEAKNESSES = [
  'Has not built a backend server or SQL database yet',
  'Finds it hard to connect React pages to live APIs',
  'GitHub profile does not have finished projects yet',
  'Needs more regular DSA practice',
  'Not sure how to plan large apps',
];

export function DiscoveryAssessment({
  initialProfile,
  isSampleActive,
  isAnalyzing,
  errorMessage,
  onRunAnalysis,
  onLoadSample,
  onCancel,
}: DiscoveryAssessmentProps) {
  const [step, setStep] = useState<number>(1);
  const [form, setForm] = useState<StudentProfile>(() => structuredClone(initialProfile));
  const [interestInput, setInterestInput] = useState('');
  const [skillInput, setSkillInput] = useState('');
  const [skillTier, setSkillTier] = useState<SkillTier>('Beginner');
  const [strengthInput, setStrengthInput] = useState('');
  const [weaknessInput, setWeaknessInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const toggleInterest = (item: string) => {
    setForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(item)
        ? prev.interests.filter((x) => x !== item)
        : [...prev.interests, item],
    }));
  };

  const addCustomInterest = () => {
    const clean = interestInput.trim();
    if (!clean) return;
    if (!form.interests.includes(clean)) {
      setForm((prev) => ({ ...prev, interests: [...prev.interests, clean] }));
    }
    setInterestInput('');
  };

  const upsertSkill = (name: string, level: SkillTier) => {
    const clean = name.trim();
    if (!clean) return;
    setForm((prev) => {
      const existing = prev.existingSkills.find((s) => s.name.toLowerCase() === clean.toLowerCase());
      if (existing) {
        return {
          ...prev,
          existingSkills: prev.existingSkills.map((s) =>
            s.name.toLowerCase() === clean.toLowerCase() ? { ...s, level } : s
          ),
        };
      }
      const next: StudentSkillInput = { name: clean, level };
      return { ...prev, existingSkills: [...prev.existingSkills, next] };
    });
  };

  const removeSkill = (name: string) => {
    setForm((prev) => ({
      ...prev,
      existingSkills: prev.existingSkills.filter((s) => s.name !== name),
    }));
  };

  const toggleListItem = (field: 'strengths' | 'weaknesses', val: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(val)
        ? prev[field].filter((x) => x !== val)
        : [...prev[field], val],
    }));
  };

  const addCustomListItem = (field: 'strengths' | 'weaknesses', val: string, clear: () => void) => {
    const clean = val.trim();
    if (!clean) return;
    if (!form[field].includes(clean)) {
      setForm((prev) => ({ ...prev, [field]: [...prev[field], clean] }));
    }
    clear();
  };

  const startBlankProfile = () => {
    setForm({
      id: `student-${Date.now()}`,
      name: '',
      education: 'B.Tech / B.E.',
      branch: '',
      year: '2nd Year',
      interests: [],
      existingSkills: [],
      preferredCareer: '',
      experience: '',
      strengths: [],
      weaknesses: [],
      dailyHours: 2,
      careerPurpose: '',
    });
    setStep(1);
    setValidationError(null);
  };

  const validateCurrentStep = (): boolean => {
    if (step === 1) {
      if (!form.name.trim() || !form.branch.trim()) {
        setValidationError('Please enter your name and your branch or subject area.');
        return false;
      }
    }
    if (step === 3) {
      if (!form.preferredCareer.trim()) {
        setValidationError('Please enter a career you want to explore.');
        return false;
      }
    }
    setValidationError(null);
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.branch.trim() || !form.preferredCareer.trim()) {
      setValidationError('Please make sure your name, branch, and career goal are filled in.');
      return;
    }
    setValidationError(null);
    await onRunAnalysis({
      ...form,
      id: form.id || `student-${Date.now()}`,
      name: form.name.trim(),
      branch: form.branch.trim(),
      preferredCareer: form.preferredCareer.trim(),
    });
  };

  const steps = [
    { num: 1, title: '1. About You' },
    { num: 2, title: '2. Interests & Skills' },
    { num: 3, title: '3. Career Goal' },
    { num: 4, title: '4. Strengths & Time' },
  ];

  return (
    <section className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
        <div>
          <p className="text-xs font-medium text-cyan-400 mb-1">
            Step-by-Step Student Assessment · No Login Needed
          </p>
          <h2 className="font-display text-2xl font-bold text-white tracking-tight">
            Tell Us About Yourself
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Answer a few easy questions below. CareerOS uses Gemini AI to suggest careers, find missing skills, and build your personal 30-day plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={startBlankProfile}
            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900/70 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Start Fresh Form
          </button>
          <button
            type="button"
            onClick={() => {
              onLoadSample();
              setValidationError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-violet-500/40 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Load Sample Student
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-2 text-xs font-medium rounded-lg text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap"
            >
              Back to Dashboard
            </button>
          )}
        </div>
      </div>

      {/* Step Navigation */}
      <nav aria-label="Assessment steps" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {steps.map((item) => {
          const isActive = step === item.num;
          const isComplete = step > item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => setStep(item.num)}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isActive
                  ? 'bg-[#121B33] border-violet-500 text-white'
                  : isComplete
                    ? 'bg-[#0F1629] border-cyan-500/40 text-slate-200'
                    : 'bg-[#0B1120] border-slate-800/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-xs shrink-0 ${
                  isActive
                    ? 'bg-violet-600 text-white'
                    : isComplete
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'bg-slate-800 text-slate-400'
                }`}
              >
                {isComplete ? <Check className="w-3.5 h-3.5" /> : item.num}
              </span>
              <span className="text-xs font-medium truncate">{item.title}</span>
            </button>
          );
        })}
      </nav>

      <form
        onSubmit={handleSubmit}
        className="bg-[#0F1629] border border-slate-800/90 rounded-xl p-6 space-y-6"
      >
        {step === 1 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="student-name" className="block text-xs font-medium text-slate-200 mb-1.5">
                  What is your name?
                </label>
                <input
                  id="student-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Example: Aarav Sharma"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label htmlFor="student-education" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Which course are you studying?
                </label>
                <select
                  id="student-education"
                  value={form.education}
                  onChange={(e) => setForm({ ...form, education: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white focus:outline-none focus:border-cyan-400"
                >
                  {EDUCATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="student-branch" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Which branch or subject are you studying?
                </label>
                <input
                  id="student-branch"
                  type="text"
                  value={form.branch}
                  onChange={(e) => setForm({ ...form, branch: e.target.value })}
                  placeholder="Example: Computer Science, Mechanical, ECE"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-200 mb-1.5">
                  Which year are you in?
                </span>
                <div className="flex flex-wrap gap-2">
                  {YEAR_OPTIONS.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setForm({ ...form, year: yr })}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        form.year === yr
                          ? 'bg-violet-600/25 border-violet-500 text-white'
                          : 'bg-[#080D1B] border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <span className="block text-xs font-medium text-slate-200 mb-1">
                What subjects or tech areas are you interested in?
              </span>
              <p className="text-xs text-slate-400 mb-2.5">
                Pick as many topics as you enjoy, or type your own below.
              </p>
              <div className="flex flex-wrap gap-2 mb-3">
                {SUGGESTED_INTERESTS.map((item) => {
                  const active = form.interests.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleInterest(item)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        active
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-[#080D1B] border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={interestInput}
                  onChange={(e) => setInterestInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomInterest();
                    }
                  }}
                  placeholder="Type another subject you enjoy (Example: Game Dev, Cloud)..."
                  className="flex-1 px-3.5 py-2 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={addCustomInterest}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-800/80">
              <span className="block text-xs font-medium text-slate-200 mb-1">
                Which programming languages or tools do you know?
              </span>
              <p className="text-xs text-slate-400 mb-2.5">
                Tap the skills you know, then choose your comfort level (Beginner, Intermediate, or Advanced).
              </p>
              <div className="flex flex-wrap gap-2 mb-3">
                {SUGGESTED_SKILLS.map((sk) => {
                  const active = form.existingSkills.some(
                    (s) => s.name.toLowerCase() === sk.toLowerCase()
                  );
                  return (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => (active ? removeSkill(sk) : upsertSkill(sk, 'Beginner'))}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        active
                          ? 'bg-violet-600/25 border-violet-500 text-violet-100'
                          : 'bg-[#080D1B] border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sk}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2 mb-4">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      upsertSkill(skillInput, skillTier);
                      setSkillInput('');
                    }
                  }}
                  placeholder="Add another language or tool (Example: Figma, Docker)..."
                  className="flex-1 px-3.5 py-2 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <select
                  value={skillTier}
                  onChange={(e) => setSkillTier(e.target.value as SkillTier)}
                  aria-label="New skill level"
                  className="px-3 py-2 rounded-lg bg-[#080D1B] border border-slate-700/80 text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    upsertSkill(skillInput, skillTier);
                    setSkillInput('');
                  }}
                  className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Skill
                </button>
              </div>

              {form.existingSkills.length > 0 && (
                <div className="divide-y divide-slate-800/80 border border-slate-800/80 rounded-lg bg-[#080D1B]">
                  {form.existingSkills.map((sk) => (
                    <div key={sk.name} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <span className="text-sm text-slate-200 font-medium">{sk.name}</span>
                      <div className="flex items-center gap-2">
                        <div className="inline-flex rounded-md border border-slate-800 p-0.5 bg-[#0F1629]">
                          {(['Beginner', 'Intermediate', 'Advanced'] as SkillTier[]).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => upsertSkill(sk.name, lvl)}
                              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                                sk.level === lvl
                                  ? 'bg-violet-600 text-white'
                                  : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeSkill(sk.name)}
                          aria-label={`Remove ${sk.name}`}
                          className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <label htmlFor="preferred-career" className="block text-xs font-medium text-slate-200 mb-1.5">
                Which career would you like to explore?
              </label>
              <input
                id="preferred-career"
                type="text"
                value={form.preferredCareer}
                onChange={(e) => setForm({ ...form, preferredCareer: e.target.value })}
                placeholder="Example: AI Full-Stack Engineer, Data Analyst, Cloud Developer"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label htmlFor="career-purpose" className="block text-xs font-medium text-slate-200 mb-1.5">
                What do you want to achieve in the next 6 to 12 months?
              </label>
              <textarea
                id="career-purpose"
                rows={3}
                value={form.careerPurpose}
                onChange={(e) => setForm({ ...form, careerPurpose: e.target.value })}
                placeholder="Example: I want to build real apps and get a good internship in my 3rd year."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label htmlFor="student-experience" className="block text-xs font-medium text-slate-200 mb-1.5">
                What projects, coding practice, or workshops have you done so far?
              </label>
              <textarea
                id="student-experience"
                rows={3}
                value={form.experience}
                onChange={(e) => setForm({ ...form, experience: e.target.value })}
                placeholder="Example: Built a simple college website in HTML/CSS, solved 50 basic C++ questions. Write 'None yet' if you are just starting."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div>
              <span className="block text-xs font-medium text-slate-200 mb-2">
                What are you good at?
              </span>
              <div className="flex flex-wrap gap-2 mb-2.5">
                {SUGGESTED_STRENGTHS.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => toggleListItem('strengths', st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      form.strengths.includes(st)
                        ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                        : 'bg-[#080D1B] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={strengthInput}
                  onChange={(e) => setStrengthInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomListItem('strengths', strengthInput, () => setStrengthInput(''));
                    }
                  }}
                  placeholder="Add something else you are good at..."
                  className="flex-1 px-3.5 py-2 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => addCustomListItem('strengths', strengthInput, () => setStrengthInput(''))}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-800/80">
              <span className="block text-xs font-medium text-slate-200 mb-2">
                What do you find hard right now?
              </span>
              <div className="flex flex-wrap gap-2 mb-2.5">
                {SUGGESTED_WEAKNESSES.map((wk) => (
                  <button
                    key={wk}
                    type="button"
                    onClick={() => toggleListItem('weaknesses', wk)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      form.weaknesses.includes(wk)
                        ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                        : 'bg-[#080D1B] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {wk}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={weaknessInput}
                  onChange={(e) => setWeaknessInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomListItem('weaknesses', weaknessInput, () => setWeaknessInput(''));
                    }
                  }}
                  placeholder="Add something you want help with..."
                  className="flex-1 px-3.5 py-2 rounded-lg bg-[#080D1B] border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => addCustomListItem('weaknesses', weaknessInput, () => setWeaknessInput(''))}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-800/80">
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="daily-hours" className="text-xs font-medium text-slate-200">
                  How much time can you spend learning every day?
                </label>
                <span className="font-mono text-sm font-semibold text-cyan-300 tabular-nums">
                  {form.dailyHours} hrs / day
                </span>
              </div>
              <input
                id="daily-hours"
                type="range"
                min={0.5}
                max={8}
                step={0.5}
                value={form.dailyHours}
                onChange={(e) => setForm({ ...form, dailyHours: Number(e.target.value) })}
                className="w-full accent-violet-500"
              />
              <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                <span>0.5 hr (Light)</span>
                <span>2 hrs (Good Pace)</span>
                <span>4+ hrs (Fast Track)</span>
              </div>
            </div>
          </div>
        )}

        {(validationError || errorMessage) && (
          <div
            role="alert"
            className="p-3.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-sm text-rose-200"
          >
            {validationError || errorMessage}
          </div>
        )}

        <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            {isSampleActive
              ? 'You can edit this sample student or start fresh, then click Find My Career.'
              : 'Your answers stay saved safely in this browser.'}
          </div>

          <div className="flex items-center gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            {step < 4 ? (
              <button
                key="next-step-btn"
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition-colors"
              >
                Next Step
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                key="submit-career-btn"
                type="submit"
                disabled={isAnalyzing}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-cyan-500 hover:from-violet-500 hover:to-cyan-400 disabled:opacity-60 text-xs font-semibold text-white transition-all whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Your Career Plan...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Find My Career
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
}
