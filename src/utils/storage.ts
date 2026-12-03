import { SAMPLE_SECOND_YEAR_JOURNEY } from '../data/sampleJourney.ts';
import type { CareerOSWorkspaceState } from '../types/career.ts';

const STORAGE_KEY = 'careeros_workspace_v1';

export function loadWorkspaceState(): CareerOSWorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return SAMPLE_SECOND_YEAR_JOURNEY;
    }
    const parsed = JSON.parse(raw) as CareerOSWorkspaceState;
    if (!parsed?.profile || !parsed?.analysis || !Array.isArray(parsed.analysis.roadmapTasks)) {
      return SAMPLE_SECOND_YEAR_JOURNEY;
    }
    return parsed;
  } catch {
    return SAMPLE_SECOND_YEAR_JOURNEY;
  }
}

export function saveWorkspaceState(state: CareerOSWorkspaceState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetToSampleJourney(): CareerOSWorkspaceState {
  const fresh = structuredClone(SAMPLE_SECOND_YEAR_JOURNEY);
  fresh.lastUpdatedAt = new Date().toISOString();
  saveWorkspaceState(fresh);
  return fresh;
}
