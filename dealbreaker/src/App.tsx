import { useEffect, useRef, useState } from 'react';
import { AppFooter } from './components/AppFooter';
import { AppHeader } from './components/AppHeader';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StageAssessment } from './components/StageAssessment';
import { StageInvestigation } from './components/StageInvestigation';
import { StageRecommendation } from './components/StageRecommendation';
import { StageSetup } from './components/StageSetup';
import type {
  AnalystNotes,
  AppStage,
  DifficultyLevel,
  IndustryOption,
  LendingRecommendationInput,
  PublicCaseStateResponse,
} from './types/dealbreaker';

const EMPTY_NOTES: AnalystNotes = {
  observations: '',
  strengths: '',
  risks: '',
  dueDiligence: '',
};

const EMPTY_FORM: LendingRecommendationInput = {
  decision: '',
  supportingReasoning: '',
  safeguardsAndNextSteps: '',
};

export default function App() {
  const [selectedIndustry, setSelectedIndustry] = useState<IndustryOption>('Random');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyLevel>('intermediate');

  const [caseState, setCaseState] = useState<PublicCaseStateResponse | null>(null);
  const [stage, setStage] = useState<AppStage>('setup');

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  // Interview state
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [interviewError, setInterviewError] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);

  // Notes auto-save state
  const [notesSaveState, setNotesSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const notesTimerRef = useRef<number | null>(null);

  // Stage 3 Recommendation state (preserved across stage navigation & failed submissions)
  const [recommendationForm, setRecommendationForm] =
    useState<LendingRecommendationInput>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [isSubmittingAssessment, setIsSubmittingAssessment] = useState(false);

  useEffect(() => {
    return () => {
      if (notesTimerRef.current) {
        window.clearTimeout(notesTimerRef.current);
      }
    };
  }, []);

  const resetAllLocalState = () => {
    if (notesTimerRef.current) {
      window.clearTimeout(notesTimerRef.current);
      notesTimerRef.current = null;
    }
    setCaseState(null);
    setStage('setup');
    setGenerationError(null);
    setInterviewError(null);
    setLastFailedMessage(null);
    setNotesSaveState('idle');
    setRecommendationForm(EMPTY_FORM);
    setFieldErrors({});
    setSubmissionError(null);
  };

  const handleStartNewCase = async () => {
    if (isGenerating || isSendingMessage || isSubmittingAssessment) return;
    setIsGenerating(true);
    setGenerationError(null);

    const previousCaseId = caseState?.caseData.caseId;
    if (previousCaseId) {
      void fetch(`/api/cases/${previousCaseId}`, { method: 'DELETE' }).catch(() => undefined);
    }

    const controller = new AbortController();
    const clientTimeout = window.setTimeout(() => controller.abort(), 60_000);

    try {
      const res = await fetch('/api/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          industry: selectedIndustry,
          difficulty: selectedDifficulty,
        }),
      });

      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        data = {};
      }

      if (!res.ok) {
        const errMsg =
          typeof data.error === 'string'
            ? data.error
            : `Unable to generate a new credit case (HTTP ${res.status}). Please retry.`;
        setGenerationError(errMsg);
        return;
      }

      const nextState = data as unknown as PublicCaseStateResponse;
      if (!nextState?.caseData?.financials?.rows || !Array.isArray(nextState.messages)) {
        setGenerationError('Received an incomplete case payload from the server. Please retry.');
        return;
      }
      setCaseState(nextState);
      setStage('investigation');
      setInterviewError(null);
      setLastFailedMessage(null);
      setNotesSaveState('idle');
      setRecommendationForm(EMPTY_FORM);
      setFieldErrors({});
      setSubmissionError(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setGenerationError('Case generation timed out waiting for a response. Please retry.');
      } else {
        setGenerationError('Network error while generating case. Please retry.');
      }
    } finally {
      window.clearTimeout(clientTimeout);
      setIsGenerating(false);
    }
  };

  const handleReturnToSetup = () => {
    if (isGenerating || isSendingMessage || isSubmittingAssessment) return;
    const previousCaseId = caseState?.caseData.caseId;
    if (previousCaseId) {
      void fetch(`/api/cases/${previousCaseId}`, { method: 'DELETE' }).catch(() => undefined);
    }
    resetAllLocalState();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateStage = async (target: AppStage) => {
    if (!caseState) return;
    if (target === 'setup') {
      handleReturnToSetup();
      return;
    }
    if (target === 'assessment' && !caseState.originalAssessment) {
      return;
    }

    setStage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    void fetch(`/api/cases/${caseState.caseData.caseId}/stage`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: target }),
    }).catch(() => undefined);
  };

  const handleSendMessage = async (message: string): Promise<boolean> => {
    if (!caseState || isSendingMessage) return false;
    setIsSendingMessage(true);
    setInterviewError(null);
    setLastFailedMessage(null);

    const controller = new AbortController();
    const clientTimeout = window.setTimeout(() => controller.abort(), 35_000);

    try {
      const res = await fetch(`/api/cases/${caseState.caseData.caseId}/interview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ message }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        setInterviewError(
          typeof data.error === 'string'
            ? data.error
            : `Failed to get management response (HTTP ${res.status}).`
        );
        setLastFailedMessage(message);
        return false;
      }

      if (!Array.isArray(data.messages)) {
        setInterviewError('Received an unexpected management response format. Your question was preserved—please retry.');
        setLastFailedMessage(message);
        return false;
      }

      setCaseState((prev) =>
        prev
          ? {
              ...prev,
              messages: data.messages as PublicCaseStateResponse['messages'],
            }
          : prev
      );
      return true;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setInterviewError('Request timed out waiting for management. Your question was preserved.');
      } else {
        setInterviewError('Network error while contacting management. Your question was preserved.');
      }
      setLastFailedMessage(message);
      return false;
    } finally {
      window.clearTimeout(clientTimeout);
      setIsSendingMessage(false);
    }
  };

  const handleUpdateNotes = (nextNotes: AnalystNotes) => {
    if (!caseState) return;
    setCaseState((prev) => (prev ? { ...prev, analystNotes: nextNotes } : prev));
    setNotesSaveState('saving');

    if (notesTimerRef.current) {
      window.clearTimeout(notesTimerRef.current);
    }

    const activeCaseId = caseState.caseData.caseId;
    notesTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/cases/${activeCaseId}/notes`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ analystNotes: nextNotes }),
        });
        setNotesSaveState(res.ok ? 'saved' : 'error');
      } catch {
        setNotesSaveState('error');
      }
    }, 450);
  };

  const validateClientForm = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    const { decision, supportingReasoning, safeguardsAndNextSteps } = recommendationForm;

    if (!decision) {
      errors.decision = 'Please select one of the four lending decisions.';
    }

    const trimmedReasoning = supportingReasoning.trim();
    const reasoningWords = trimmedReasoning.split(/\s+/).filter(Boolean);
    if (trimmedReasoning.length < 40 || reasoningWords.length < 8) {
      errors.supportingReasoning =
        'Please provide substantive supporting reasoning grounded in the borrower’s financials and risks (at least 8 words).';
    }

    const trimmedSafeguards = safeguardsAndNextSteps.trim();
    const safeguardWords = trimmedSafeguards.split(/\s+/).filter(Boolean);
    if (decision === 'Approve with Conditions' || decision === 'Defer Pending Additional Information') {
      if (trimmedSafeguards.length < 20 || safeguardWords.length < 4) {
        errors.safeguardsAndNextSteps =
          decision === 'Approve with Conditions'
            ? 'Please specify concrete loan conditions, covenants, or collateral safeguards.'
            : 'Please specify the additional information or due diligence items required before making a decision.';
      }
    } else if (trimmedSafeguards.length < 12 || safeguardWords.length < 3) {
      errors.safeguardsAndNextSteps =
        decision === 'Decline'
          ? 'Please note the key rationale or constructive next steps to communicate with the borrower.'
          : 'Please note standard monitoring covenants, reporting conditions, or closing next steps.';
    }

    return errors;
  };

  const handleSubmitRecommendation = async () => {
    if (!caseState || isSubmittingAssessment) return;

    const clientErrors = validateClientForm();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setSubmissionError('Please complete all highlighted fields before submitting.');
      return;
    }

    setFieldErrors({});
    setSubmissionError(null);
    setIsSubmittingAssessment(true);

    const controller = new AbortController();
    const clientTimeout = window.setTimeout(() => controller.abort(), 45_000);

    try {
      const res = await fetch(`/api/cases/${caseState.caseData.caseId}/assess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(recommendationForm),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        data = {};
      }

      if (!res.ok) {
        if (data.fieldErrors && typeof data.fieldErrors === 'object') {
          setFieldErrors(data.fieldErrors as Record<string, string>);
        }
        setSubmissionError(
          typeof data.error === 'string'
            ? data.error
            : `Unable to submit recommendation for assessment (HTTP ${res.status}).`
        );
        return;
      }

      const nextState = data as unknown as PublicCaseStateResponse;
      if (!nextState?.originalAssessment || !nextState?.originalSubmission) {
        setSubmissionError('Received an incomplete assessment response. Your entered text has been preserved—please retry.');
        return;
      }
      setCaseState(nextState);
      setStage('assessment');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setSubmissionError(
          'Assessment request timed out. Your entered recommendation has been preserved—please retry.'
        );
      } else {
        setSubmissionError(
          'Network error while evaluating recommendation. Your entered text has been preserved.'
        );
      }
    } finally {
      window.clearTimeout(clientTimeout);
      setIsSubmittingAssessment(false);
    }
  };

  const handleReviseRecommendation = () => {
    if (!caseState) return;
    const latest = caseState.revisedSubmission ?? caseState.originalSubmission;
    if (latest) {
      setRecommendationForm({
        decision: latest.decision,
        supportingReasoning: latest.supportingReasoning,
        safeguardsAndNextSteps: latest.safeguardsAndNextSteps,
      });
    }
    setFieldErrors({});
    setSubmissionError(null);
    void handleNavigateStage('recommendation');
  };

  const handleFinishSession = () => {
    void handleNavigateStage('completed');
  };

  const isBusy = isGenerating || isSendingMessage || isSubmittingAssessment;

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#172B4D]">
      <AppHeader
        stage={stage}
        hasActiveCase={caseState !== null}
        hasAssessment={Boolean(caseState?.originalAssessment)}
        isBusy={isBusy}
        onNavigateStage={(target) => void handleNavigateStage(target)}
        onStartNewCaseClick={handleReturnToSetup}
      />

      <main className="flex-1">
        <ErrorBoundary onReset={resetAllLocalState}>
          {stage === 'setup' || !caseState ? (
            <StageSetup
              selectedIndustry={selectedIndustry}
              selectedDifficulty={selectedDifficulty}
              isGenerating={isGenerating}
              error={generationError}
              onSelectIndustry={setSelectedIndustry}
              onSelectDifficulty={setSelectedDifficulty}
              onStartCase={() => void handleStartNewCase()}
            />
          ) : stage === 'investigation' ? (
            <StageInvestigation
              caseData={caseState.caseData}
              messages={caseState.messages}
              analystNotes={caseState.analystNotes ?? EMPTY_NOTES}
              isSendingMessage={isSendingMessage}
              interviewError={interviewError}
              lastFailedMessage={lastFailedMessage}
              notesSaveState={notesSaveState}
              onSendMessage={handleSendMessage}
              onUpdateNotes={handleUpdateNotes}
              onProceedToRecommendation={() => void handleNavigateStage('recommendation')}
            />
          ) : stage === 'recommendation' ? (
            <StageRecommendation
              caseData={caseState.caseData}
              messages={caseState.messages}
              analystNotes={caseState.analystNotes ?? EMPTY_NOTES}
              formState={recommendationForm}
              isRevising={Boolean(caseState.originalAssessment)}
              isSubmitting={isSubmittingAssessment}
              submissionError={submissionError}
              fieldErrors={fieldErrors}
              onChangeForm={(next) => {
                setRecommendationForm(next);
                if (Object.keys(fieldErrors).length > 0) {
                  setFieldErrors({});
                }
              }}
              onBackToInvestigation={() => void handleNavigateStage('investigation')}
              onSubmitRecommendation={() => void handleSubmitRecommendation()}
            />
          ) : caseState.originalSubmission && caseState.originalAssessment ? (
            <StageAssessment
              caseData={caseState.caseData}
              messages={caseState.messages}
              originalSubmission={caseState.originalSubmission}
              originalAssessment={caseState.originalAssessment}
              revisedSubmission={caseState.revisedSubmission}
              revisedAssessment={caseState.revisedAssessment}
              isCompleted={stage === 'completed'}
              onReviseRecommendation={handleReviseRecommendation}
              onStartNewCase={handleReturnToSetup}
              onFinishSession={handleFinishSession}
            />
          ) : null}
        </ErrorBoundary>
      </main>

      <AppFooter />
    </div>
  );
}
