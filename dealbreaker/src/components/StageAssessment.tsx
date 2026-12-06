import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  Flag,
  PlusCircle,
} from 'lucide-react';
import type {
  AssessmentResult,
  DimensionStatus,
  InterviewMessage,
  PublicCaseData,
  SubmittedRecommendation,
} from '../types/dealbreaker';
import { FinancialOverviewPanel } from './FinancialOverviewPanel';

interface StageAssessmentProps {
  caseData: PublicCaseData;
  messages: InterviewMessage[];
  originalSubmission: SubmittedRecommendation;
  originalAssessment: AssessmentResult;
  revisedSubmission: SubmittedRecommendation | null;
  revisedAssessment: AssessmentResult | null;
  isCompleted: boolean;
  onReviseRecommendation: () => void;
  onStartNewCase: () => void;
  onFinishSession: () => void;
}

function StatusLabel({ status }: { status: DimensionStatus }) {
  if (status === 'Strong') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>Strong</span>
      </span>
    );
  }
  if (status === 'Developing') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <Clock className="h-4 w-4 shrink-0" />
        <span>Developing</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>Needs Attention</span>
    </span>
  );
}

export function StageAssessment({
  caseData,
  messages,
  originalSubmission,
  originalAssessment,
  revisedSubmission,
  revisedAssessment,
  isCompleted,
  onReviseRecommendation,
  onStartNewCase,
  onFinishSession,
}: StageAssessmentProps) {
  const hasRevision = Boolean(revisedSubmission && revisedAssessment);
  const [viewMode, setViewMode] = useState<'revised' | 'original'>(
    hasRevision ? 'revised' : 'original'
  );
  const [showCaseReference, setShowCaseReference] = useState(false);

  const safeMessages = Array.isArray(messages) ? messages : [];
  const activeAssessment =
    hasRevision && viewMode === 'revised' && revisedAssessment
      ? revisedAssessment
      : originalAssessment;
  const activeSubmission =
    hasRevision && viewMode === 'revised' && revisedSubmission
      ? revisedSubmission
      : originalSubmission;

  const strengthsList = Array.isArray(activeAssessment.strengths) ? activeAssessment.strengths : [];
  const overlookedList = Array.isArray(activeAssessment.overlookedRisksAndGaps)
    ? activeAssessment.overlookedRisksAndGaps
    : [];
  const dimensionsList = Array.isArray(activeAssessment.dimensions) ? activeAssessment.dimensions : [];
  const suggestionsList = Array.isArray(activeAssessment.suggestionsForImprovement)
    ? activeAssessment.suggestionsForImprovement
    : [];
  const breakdown = activeAssessment.discoveryBreakdown ?? {
    initiallyVisibleUsed: [],
    discoveredInInterview: [],
    missedOrUndisclosed: [],
    unresolvableGaps: [],
  };
  const refAnalysis = activeAssessment.referenceAnalysis;
  const defensibleAlternatives = Array.isArray(refAnalysis?.defensibleAlternatives)
    ? refAnalysis.defensibleAlternatives
    : [];
  const keyDrivers = Array.isArray(refAnalysis?.keyDrivers) ? refAnalysis.keyDrivers : [];
  const refNextSteps = Array.isArray(refAnalysis?.recommendedConditionsOrNextSteps)
    ? refAnalysis.recommendedConditionsOrNextSteps
    : [];

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#64748B]">
            <span>{caseData.companyName}</span>
            <span aria-hidden="true">·</span>
            <span>{caseData.industry}</span>
            <span aria-hidden="true">·</span>
            <span>{isCompleted ? 'Session Completed' : 'Credit Analyst Assessment'}</span>
          </div>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#102A43]">
            {isCompleted ? 'Case Summary & Final Assessment' : 'Commercial Credit Assessment'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isCompleted && (
            <button
              type="button"
              onClick={onReviseRecommendation}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#102A43] transition-colors hover:bg-[#F5F7FA] focus-visible:outline-2 focus-visible:outline-[#2563EB] whitespace-nowrap"
            >
              <Edit3 className="h-4 w-4" />
              <span>Revise Recommendation</span>
            </button>
          )}
          <button
            type="button"
            onClick={onStartNewCase}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A5F] focus-visible:outline-2 focus-visible:outline-[#2563EB] whitespace-nowrap"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Start New Case</span>
          </button>
          {!isCompleted && (
            <button
              type="button"
              onClick={onFinishSession}
              className="inline-flex items-center gap-2 rounded-lg bg-[#102A43] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A5F] focus-visible:outline-2 focus-visible:outline-[#2563EB] whitespace-nowrap"
            >
              <Flag className="h-4 w-4" />
              <span>Finish Session</span>
            </button>
          )}
        </div>
      </div>

      {/* Simulation Notice */}
      <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] px-4 py-3 text-xs text-[#64748B]">
        <strong className="font-semibold text-[#102A43]">Simulation Notice:</strong> This feedback
        evaluates independent commercial credit reasoning on a fictional borrower. It is not a
        validated credit rating, official score, or professional lending advice.
      </div>

      {/* Revision Comparison Panel */}
      {hasRevision && revisedAssessment?.revisionComparison && revisedSubmission && (
        <section className="rounded-xl border border-[#BFDBFE] bg-[#DBEAFE]/25 p-6 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#102A43]">
                Revision Comparison: Original vs. Revised Submission
              </h2>
              <p className="mt-1 text-sm text-[#172B4D]">
                {revisedAssessment.revisionComparison.summary}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-white p-1 border border-[#E2E8F0] shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('revised')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'revised'
                    ? 'bg-[#102A43] text-white'
                    : 'text-[#64748B] hover:text-[#102A43]'
                }`}
              >
                Revised Assessment
              </button>
              <button
                type="button"
                onClick={() => setViewMode('original')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'original'
                    ? 'bg-[#102A43] text-white'
                    : 'text-[#64748B] hover:text-[#102A43]'
                }`}
              >
                Original Assessment
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-4 space-y-2">
              <p className="text-xs font-semibold text-emerald-700">Improvements Made</p>
              <ul className="list-disc pl-4 space-y-1 text-sm text-[#172B4D]">
                {(revisedAssessment.revisionComparison.improvementsMade ?? []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-4 space-y-2">
              <p className="text-xs font-semibold text-amber-700">Remaining Weaknesses</p>
              <ul className="list-disc pl-4 space-y-1 text-sm text-[#172B4D]">
                {(revisedAssessment.revisionComparison.remainingWeaknesses ?? []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* 1. Submission Summary & Overall Assessment */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-3 border-b border-[#E2E8F0] pb-5 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-6">
            <div>
              <p className="text-xs font-medium text-[#64748B]">Your Lending Decision</p>
              <p className="mt-1 font-display text-lg font-bold text-[#102A43]">
                {activeSubmission.decision}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Reference Decision</p>
              <p className="mt-1 font-display text-base font-semibold text-[#1E3A5F]">
                {activeAssessment.referenceAnalysis.recommendedDecision}
              </p>
            </div>
            {defensibleAlternatives.length > 0 && (
              <div>
                <p className="text-xs font-medium text-[#64748B]">Defensible Alternatives</p>
                <p className="mt-1 text-xs text-[#172B4D]">
                  {defensibleAlternatives.join(' · ')}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-8 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#102A43]">
              Overall Analyst Assessment
            </h2>
            <p className="text-sm leading-relaxed text-[#172B4D]">
              {activeAssessment.overallAssessment}
            </p>
            <div className="rounded-lg bg-[#F5F7FA] p-3.5 text-xs leading-relaxed text-[#64748B]">
              <strong className="font-semibold text-[#102A43]">Submission Summary: </strong>
              {activeAssessment.submissionSummary}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Strengths vs. Overlooked Risks */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <h2 className="font-display text-base font-semibold text-[#102A43]">
              Strengths of Your Submission
            </h2>
          </div>
          <ul className="space-y-2 text-sm leading-relaxed text-[#172B4D]">
            {strengthsList.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            <h2 className="font-display text-base font-semibold text-[#102A43]">
              Overlooked Risks & Information Gaps
            </h2>
          </div>
          <ul className="space-y-2 text-sm leading-relaxed text-[#172B4D]">
            {overlookedList.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3. Five-Dimension Credit Evaluation */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="border-b border-[#E2E8F0] bg-[#F5F7FA] px-6 py-4">
          <h2 className="font-display text-base font-semibold text-[#102A43]">
            Evaluation Across the Five Credit Dimensions
          </h2>
        </div>
        <div className="divide-y divide-[#E2E8F0]">
          {dimensionsList.map((dim, idx) => (
            <div key={dim.dimension} className="p-6 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[#102A43]">
                  <span className="mr-2 font-mono text-xs text-[#2563EB] tabular-nums">
                    0{idx + 1}.
                  </span>
                  {dim.dimension}
                </h3>
                <StatusLabel status={dim.status} />
              </div>
              <p className="text-sm leading-relaxed text-[#172B4D]">{dim.evaluation}</p>
              <p className="text-xs font-medium text-[#64748B]">
                Key takeaway: {dim.keyTakeaway}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Evidence & Due Diligence Audit */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#102A43]">
          Due Diligence & Information Audit
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-4 space-y-2">
            <h3 className="text-xs font-semibold text-[#102A43]">Initially Visible Facts Referenced</h3>
            <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed text-[#172B4D]">
              {(breakdown.initiallyVisibleUsed ?? []).length > 0 ? (
                (breakdown.initiallyVisibleUsed ?? []).map((x, i) => <li key={i}>{x}</li>)
              ) : (
                <li className="text-[#64748B]">None explicitly cited.</li>
              )}
            </ul>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-4 space-y-2">
            <h3 className="text-xs font-semibold text-[#102A43]">Discovered via Management Interview</h3>
            <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed text-[#172B4D]">
              {(breakdown.discoveredInInterview ?? []).length > 0 ? (
                (breakdown.discoveredInInterview ?? []).map((x, i) => <li key={i}>{x}</li>)
              ) : (
                <li className="text-[#64748B]">No hidden management facts were uncovered.</li>
              )}
            </ul>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-4 space-y-2">
            <h3 className="text-xs font-semibold text-[#102A43]">Remained Undisclosed / Missed</h3>
            <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed text-[#172B4D]">
              {(breakdown.missedOrUndisclosed ?? []).length > 0 ? (
                (breakdown.missedOrUndisclosed ?? []).map((x, i) => <li key={i}>{x}</li>)
              ) : (
                <li className="text-[#64748B]">All material management facts were uncovered.</li>
              )}
            </ul>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-4 space-y-2">
            <h3 className="text-xs font-semibold text-[#102A43]">Unresolvable Case Information Gaps</h3>
            <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed text-[#172B4D]">
              {(breakdown.unresolvableGaps ?? []).map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 5. Reference Credit Analysis & Suggestions */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#102A43]">
              Reference Credit Analysis
            </h2>
            <span className="text-xs font-semibold text-[#1E3A5F]">
              Underlying Credit Profile: {refAnalysis.creditProfileReveal}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-[#172B4D]">
            {refAnalysis.analysisNarrative}
          </p>

          <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-[#102A43]">Core Credit Drivers</h3>
              <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed text-[#172B4D]">
                {keyDrivers.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-[#102A43]">
                Recommended Safeguards / Next Steps
              </h3>
              <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed text-[#172B4D]">
                {refNextSteps.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#102A43]">
            Specific Suggestions for Improvement
          </h2>
          <ul className="space-y-3 text-sm leading-relaxed text-[#172B4D]">
            {suggestionsList.map((sug, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="font-mono text-xs font-semibold text-[#2563EB] mt-0.5 tabular-nums">
                  0{i + 1}.
                </span>
                <span>{sug}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Collapsible Case Financials & Transcript Review */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCaseReference((prev) => !prev)}
          className="flex w-full items-center justify-between px-6 py-4 text-left text-sm font-semibold text-[#102A43] hover:bg-[#F5F7FA] transition-colors"
        >
          <span>Review Case Financials & Management Interview Transcript</span>
          {showCaseReference ? (
            <ChevronUp className="h-4 w-4 text-[#64748B]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#64748B]" />
          )}
        </button>

        {showCaseReference && (
          <div className="border-t border-[#E2E8F0] p-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <FinancialOverviewPanel caseData={caseData} compact />
            </div>
            <div className="lg:col-span-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#102A43]">
                Management Interview Transcript
              </h3>
              {safeMessages.length === 0 ? (
                <p className="text-sm text-[#64748B]">No interview questions were asked.</p>
              ) : (
                <div className="max-h-[520px] overflow-y-auto space-y-3 pr-1">
                  {safeMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-3 text-xs leading-relaxed text-[#172B4D]"
                    >
                      <div className="mb-1 font-semibold text-[#102A43]">
                        {msg.role === 'user' ? 'Analyst (You)' : 'Management / Guidance'}
                      </div>
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
