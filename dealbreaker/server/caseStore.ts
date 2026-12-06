import crypto from 'crypto';
import type {
  AnalystNotes,
  AppStage,
  AssessmentResult,
  CreditProfile,
  DifficultyLevel,
  FinancingPurpose,
  InterviewMessage,
  PublicCaseData,
  PublicCaseStateResponse,
  SpecificIndustry,
  SubmittedRecommendation,
} from '../src/types/dealbreaker.ts';

export interface HiddenManagementFact {
  id: string;
  topic: string;
  fact: string;
  disclosed: boolean;
}

export interface ServerHiddenRecord {
  creditProfile: CreditProfile;
  materialStrengths: string[];
  materialRisks: string[];
  hiddenManagementFacts: HiddenManagementFact[];
  unavailableInformation: string[];
  referenceAnalysis: {
    recommendedDecision: SubmittedRecommendation['decision'];
    defensibleAlternatives: string[];
    analysisNarrative: string;
    keyDrivers: string[];
    recommendedConditionsOrNextSteps: string[];
  };
}

export interface CaseSessionRecord {
  caseId: string;
  createdAt: number;
  lastAccessedAt: number;
  difficulty: DifficultyLevel;
  selectedIndustry: SpecificIndustry;
  selectedPurpose: FinancingPurpose;
  publicCase: PublicCaseData;
  hiddenRecord: ServerHiddenRecord;
  stage: AppStage;
  messages: InterviewMessage[];
  analystNotes: AnalystNotes;
  originalSubmission: SubmittedRecommendation | null;
  originalAssessment: AssessmentResult | null;
  revisedSubmission: SubmittedRecommendation | null;
  revisedAssessment: AssessmentResult | null;
  inFlight: boolean;
}

const MAX_CASES = 200;
const TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

const caseMap = new Map<string, CaseSessionRecord>();

export const recentHistory = {
  industries: [] as SpecificIndustry[],
  purposes: [] as FinancingPurpose[],
  profiles: [] as CreditProfile[],
  companyNames: [] as string[],
};

export function recordGenerationHistory(
  industry: SpecificIndustry,
  purpose: FinancingPurpose,
  profile: CreditProfile,
  companyName?: string
): void {
  recentHistory.industries.unshift(industry);
  recentHistory.purposes.unshift(purpose);
  recentHistory.profiles.unshift(profile);
  if (companyName) recentHistory.companyNames.unshift(companyName);

  if (recentHistory.industries.length > 8) recentHistory.industries.pop();
  if (recentHistory.purposes.length > 8) recentHistory.purposes.pop();
  if (recentHistory.profiles.length > 6) recentHistory.profiles.pop();
  if (recentHistory.companyNames.length > 15) recentHistory.companyNames.pop();
}

function pruneExpiredCases(): void {
  const now = Date.now();
  for (const [id, record] of caseMap.entries()) {
    if (now - record.lastAccessedAt > TTL_MS) {
      caseMap.delete(id);
    }
  }
  if (caseMap.size > MAX_CASES) {
    const entries = Array.from(caseMap.entries()).sort(
      (a, b) => a[1].lastAccessedAt - b[1].lastAccessedAt
    );
    const removeCount = caseMap.size - MAX_CASES;
    for (let i = 0; i < removeCount; i++) {
      caseMap.delete(entries[i][0]);
    }
  }
}

export function createCaseId(): string {
  return crypto.randomUUID();
}

export function saveCase(record: CaseSessionRecord): void {
  pruneExpiredCases();
  caseMap.set(record.caseId, record);
}

export function getCase(caseId: string): CaseSessionRecord | undefined {
  const record = caseMap.get(caseId);
  if (!record) return undefined;
  record.lastAccessedAt = Date.now();
  return record;
}

export function deleteCase(caseId: string): void {
  caseMap.delete(caseId);
}

export function toPublicCaseState(record: CaseSessionRecord): PublicCaseStateResponse {
  const canExposeAssessment =
    record.stage === 'assessment' ||
    record.stage === 'completed' ||
    record.originalAssessment !== null;

  return {
    caseData: record.publicCase,
    stage: record.stage,
    messages: record.messages,
    analystNotes: record.analystNotes,
    originalSubmission: record.originalSubmission,
    originalAssessment: canExposeAssessment ? record.originalAssessment : null,
    revisedSubmission: record.revisedSubmission,
    revisedAssessment: canExposeAssessment ? record.revisedAssessment : null,
  };
}
