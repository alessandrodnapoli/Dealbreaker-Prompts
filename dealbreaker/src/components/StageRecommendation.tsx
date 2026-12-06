import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  FileText,
  Loader2,
  MessageSquare,
  RefreshCw,
  TableProperties,
} from 'lucide-react';
import type {
  AnalystNotes,
  InterviewMessage,
  LendingDecision,
  LendingRecommendationInput,
  PublicCaseData,
} from '../types/dealbreaker';
import { FinancialOverviewPanel } from './FinancialOverviewPanel';

interface StageRecommendationProps {
  caseData: PublicCaseData;
  messages: InterviewMessage[];
  analystNotes: AnalystNotes;
  formState: LendingRecommendationInput;
  isRevising: boolean;
  isSubmitting: boolean;
  submissionError: string | null;
  fieldErrors: Record<string, string>;
  onChangeForm: (next: LendingRecommendationInput) => void;
  onBackToInvestigation: () => void;
  onSubmitRecommendation: () => void;
}

const DECISIONS: { value: LendingDecision; description: string }[] = [
  {
    value: 'Approve',
    description: 'Credit profile and repayment capacity support financing on standard terms.',
  },
  {
    value: 'Approve with Conditions',
    description: 'Viable credit subject to specific covenants, collateral, or structural safeguards.',
  },
  {
    value: 'Defer Pending Additional Information',
    description: 'Material uncertainties must be resolved before an underwriting decision can be made.',
  },
  {
    value: 'Decline',
    description: 'Repayment capacity, leverage, or structural risks outweigh acceptable mitigation.',
  },
];

export function StageRecommendation({
  caseData,
  messages,
  analystNotes,
  formState,
  isRevising,
  isSubmitting,
  submissionError,
  fieldErrors,
  onChangeForm,
  onBackToInvestigation,
  onSubmitRecommendation,
}: StageRecommendationProps) {
  const [refTab, setRefTab] = useState<'financials' | 'interview' | 'notes'>('financials');
  const safeMessages = Array.isArray(messages) ? messages : [];
  const safeNotes: AnalystNotes = {
    observations: typeof analystNotes?.observations === 'string' ? analystNotes.observations : '',
    strengths: typeof analystNotes?.strengths === 'string' ? analystNotes.strengths : '',
    risks: typeof analystNotes?.risks === 'string' ? analystNotes.risks : '',
    dueDiligence: typeof analystNotes?.dueDiligence === 'string' ? analystNotes.dueDiligence : '',
  };

  const safeguardHeading =
    formState.decision === 'Approve with Conditions'
      ? 'Proposed Conditions, Covenants & Collateral Safeguards'
      : formState.decision === 'Defer Pending Additional Information'
      ? 'Required Additional Information & Verification Steps'
      : formState.decision === 'Decline'
      ? 'Key Decline Rationale & Constructive Next Steps'
      : 'Monitoring Conditions, Safeguards & Closing Next Steps';

  const safeguardPlaceholder =
    formState.decision === 'Approve with Conditions'
      ? 'Specify financial covenants (e.g., leverage or coverage thresholds), collateral filings, reporting requirements, or structural conditions...'
      : formState.decision === 'Defer Pending Additional Information'
      ? 'List the exact documents, aging schedules, appraisals, or management clarifications required before reconsidering...'
      : formState.decision === 'Decline'
      ? 'Outline the primary credit issues driving the decline and any milestones that could make a future request viable...'
      : 'Specify standard reporting requirements, monitoring covenants, and closing verification items...';

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSubmitting) {
      onSubmitRecommendation();
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Reference Panel */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F5F7FA] px-4 py-2.5">
              <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0]/60 p-1" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={refTab === 'financials'}
                  onClick={() => setRefTab('financials')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    refTab === 'financials'
                      ? 'bg-white text-[#102A43] shadow-xs'
                      : 'text-[#64748B] hover:text-[#102A43]'
                  }`}
                >
                  <TableProperties className="h-3.5 w-3.5" />
                  <span>Financials</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={refTab === 'interview'}
                  onClick={() => setRefTab('interview')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    refTab === 'interview'
                      ? 'bg-white text-[#102A43] shadow-xs'
                      : 'text-[#64748B] hover:text-[#102A43]'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Interview ({safeMessages.filter((m) => m.role === 'user').length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={refTab === 'notes'}
                  onClick={() => setRefTab('notes')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    refTab === 'notes'
                      ? 'bg-white text-[#102A43] shadow-xs'
                      : 'text-[#64748B] hover:text-[#102A43]'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Notes</span>
                </button>
              </div>
            </div>

            <div className="max-h-[75vh] overflow-y-auto p-4">
              {refTab === 'financials' && <FinancialOverviewPanel caseData={caseData} compact />}

              {refTab === 'interview' && (
                <div className="space-y-3">
                  {safeMessages.length === 0 ? (
                    <p className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-4 text-sm text-[#64748B]">
                      No management due diligence questions were asked during Stage 2. You can return
                      to Investigation to question management before submitting.
                    </p>
                  ) : (
                    safeMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-lg border p-3.5 text-sm ${
                          msg.role === 'user'
                            ? 'border-[#102A43]/15 bg-[#102A43] text-white'
                            : 'border-[#E2E8F0] bg-[#F5F7FA] text-[#172B4D]'
                        }`}
                      >
                        <div
                          className={`mb-1 text-[11px] font-semibold ${
                            msg.role === 'user' ? 'text-[#94A3B8]' : 'text-[#1E3A5F]'
                          }`}
                        >
                          {msg.role === 'user' ? 'Credit Analyst (You)' : `${caseData.companyName} Management`}
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {refTab === 'notes' && (
                <div className="space-y-4">
                  {[
                    { label: 'Initial Financial Observations', val: safeNotes.observations },
                    { label: 'Credit Strengths', val: safeNotes.strengths },
                    { label: 'Material Risks & Concerns', val: safeNotes.risks },
                    { label: 'Due Diligence Findings & Open Gaps', val: safeNotes.dueDiligence },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-3.5">
                      <p className="text-xs font-semibold text-[#102A43]">{item.label}</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-[#172B4D]">
                        {item.val.trim() || 'No notes recorded.'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Recommendation Form */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleFormSubmit}
            noValidate
            className="rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 space-y-6"
          >
            <div className="border-b border-[#E2E8F0] pb-4">
              <p className="text-xs font-medium text-[#2563EB]">
                Stage 3 · Credit Underwriting Memo
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#102A43]">
                {isRevising ? 'Revise Lending Recommendation' : 'Submit Lending Recommendation'}
              </h1>
              <p className="mt-1 text-sm text-[#64748B]">
                Formulate an independent credit decision for{' '}
                <strong className="font-semibold text-[#102A43]">{caseData.companyName}</strong> based on
                verified financial data and due diligence findings.
              </p>
            </div>

            {isRevising && (
              <div className="rounded-lg border border-[#BFDBFE] bg-[#DBEAFE]/40 p-3.5 text-sm text-[#102A43]">
                Revising your recommendation preserves your original submission and assessment for
                side-by-side comparison after re-evaluation.
              </div>
            )}

            {/* Decision Selector */}
            <div className="space-y-2.5">
              <span className="block text-sm font-semibold text-[#102A43]">
                1. Select Lending Decision
              </span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Lending decision">
                {DECISIONS.map((option) => {
                  const selected = formState.decision === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={isSubmitting}
                      onClick={() => onChangeForm({ ...formState, decision: option.value })}
                      className={`rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                        selected
                          ? 'border-[#2563EB] bg-[#DBEAFE]/35 ring-1 ring-[#2563EB]'
                          : 'border-[#E2E8F0] bg-white hover:bg-[#F5F7FA]'
                      }`}
                    >
                      <div className="font-display text-sm font-semibold text-[#102A43]">
                        {option.value}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>
              {fieldErrors.decision && (
                <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{fieldErrors.decision}</span>
                </p>
              )}
            </div>

            {/* Supporting Reasoning */}
            <div className="space-y-2">
              <label
                htmlFor="supporting-reasoning"
                className="block text-sm font-semibold text-[#102A43]"
              >
                2. Supporting Credit Reasoning & Evidence
              </label>
              <p className="text-xs text-[#64748B]">
                Connect historical performance, cash conversion, leverage, management disclosures, and
                unverified gaps directly to the borrower’s repayment capacity.
              </p>
              <textarea
                id="supporting-reasoning"
                rows={6}
                disabled={isSubmitting}
                value={formState.supportingReasoning}
                onChange={(e) =>
                  onChangeForm({ ...formState, supportingReasoning: e.target.value })
                }
                placeholder="Explain the key credit strengths, material risks, financial ratios, and management findings supporting your decision..."
                className={`w-full rounded-lg border px-3.5 py-3 text-sm text-[#172B4D] placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 ${
                  fieldErrors.supportingReasoning
                    ? 'border-red-300 bg-red-50/30 focus:border-red-500 focus:ring-red-200'
                    : 'border-[#E2E8F0] bg-white focus:border-[#2563EB] focus:ring-[#DBEAFE]'
                }`}
              />
              {fieldErrors.supportingReasoning && (
                <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{fieldErrors.supportingReasoning}</span>
                </p>
              )}
            </div>

            {/* Safeguards / Conditions / Next Steps */}
            <div className="space-y-2">
              <label
                htmlFor="safeguards-next-steps"
                className="block text-sm font-semibold text-[#102A43]"
              >
                3. {safeguardHeading}
              </label>
              <textarea
                id="safeguards-next-steps"
                rows={4}
                disabled={isSubmitting}
                value={formState.safeguardsAndNextSteps}
                onChange={(e) =>
                  onChangeForm({ ...formState, safeguardsAndNextSteps: e.target.value })
                }
                placeholder={safeguardPlaceholder}
                className={`w-full rounded-lg border px-3.5 py-3 text-sm text-[#172B4D] placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 ${
                  fieldErrors.safeguardsAndNextSteps
                    ? 'border-red-300 bg-red-50/30 focus:border-red-500 focus:ring-red-200'
                    : 'border-[#E2E8F0] bg-white focus:border-[#2563EB] focus:ring-[#DBEAFE]'
                }`}
              />
              {fieldErrors.safeguardsAndNextSteps && (
                <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{fieldErrors.safeguardsAndNextSteps}</span>
                </p>
              )}
            </div>

            {submissionError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div className="flex-1 space-y-1.5">
                  <p>{submissionError}</p>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={onSubmitRecommendation}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-900 underline hover:no-underline"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry submission
                  </button>
                </div>
              </div>
            )}

            {/* Form Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onBackToInvestigation}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#102A43] transition-colors hover:bg-[#F5F7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:opacity-50 whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Investigation</span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A5F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-70 whitespace-nowrap"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Evaluating Credit Memo...</span>
                  </>
                ) : (
                  <>
                    <span>Submit for Assessment</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
