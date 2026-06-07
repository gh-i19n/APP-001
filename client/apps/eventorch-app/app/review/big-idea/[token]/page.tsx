'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { Button } from '@eventorch/ui/components/button';
import { BigIdeaBlueprintCard } from '@/modules/events/_views/planning/big-idea-section';
import type { EventBigIdea } from '@/modules/events/types/corporate-planning';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

type ReviewData = {
  eventName: string;
  bigIdea: EventBigIdea;
  tokenStatus: 'PENDING' | 'APPROVED' | 'CHANGES_REQUESTED';
  clientComment: string;
  expired: boolean;
};

async function fetchReview(token: string): Promise<ReviewData> {
  const res = await fetch(`${API_BASE}/api/v1/public/big-idea-review/${token}`);
  if (!res.ok) throw new Error('Review not found');
  const json = await res.json();
  return json.data;
}

async function submitDecision(token: string, decision: string, comment: string) {
  const res = await fetch(`${API_BASE}/api/v1/public/big-idea-review/${token}/decision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision, comment }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? 'Failed to submit decision');
  }
}

async function downloadReview(
  token: string,
  format: 'pdf' | 'docx',
): Promise<void> {
  const response = await fetch(
    `${API_BASE}/api/v1/public/big-idea-review/${token}/export?format=${format}`,
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message ?? `Failed to download ${format.toUpperCase()}`);
  }

  const disposition = response.headers.get('content-disposition');
  const filename = disposition?.match(/filename="([^"]+)"/)?.[1]
    ?? `big-idea-blueprint.${format}`;
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

type Screen = 'loading' | 'error' | 'already-decided' | 'expired' | 'review' | 'confirm-changes' | 'done';

export default function BigIdeaReviewPage() {
  const { token } = useParams<{ token: string }>();
  const [screen, setScreen] = useState<Screen>('loading');
  const [data, setData] = useState<ReviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'docx' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [decision, setDecision] = useState<'APPROVED' | 'CHANGES_REQUESTED' | null>(null);

  useEffect(() => {
    if (!token) return;
    // Read ?action= query param and pre-select action
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    if (action === 'approve') setDecision('APPROVED');
    if (action === 'changes') setDecision('CHANGES_REQUESTED');

    fetchReview(token)
      .then((d) => {
        setData(d);
        if (d.expired) { setScreen('expired'); return; }
        if (d.tokenStatus !== 'PENDING') { setScreen('already-decided'); return; }
        setScreen('review');
      })
      .catch(() => setScreen('error'));
  }, [token]);

  async function handleApprove() {
    if (!token) return;
    setSubmitting(true);
    try {
      await submitDecision(token, 'APPROVED', '');
      setDecision('APPROVED');
      setScreen('done');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestChanges() {
    if (!token) return;
    if (!comment.trim()) { setError('Please describe the changes you need.'); return; }
    setSubmitting(true);
    setError(null);
    try {
      await submitDecision(token, 'CHANGES_REQUESTED', comment.trim());
      setDecision('CHANGES_REQUESTED');
      setScreen('done');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExport(format: 'pdf' | 'docx') {
    if (!token) return;
    setExportingFormat(format);
    setExportError(null);
    try {
      await downloadReview(token, format);
    } catch (exportFailure: unknown) {
      setExportError(
        exportFailure instanceof Error
          ? exportFailure.message
          : 'The blueprint could not be downloaded.',
      );
    } finally {
      setExportingFormat(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F3F4F6]">
      {/* Topbar */}
      <div className="bg-[#0A0A0A] px-6 py-4">
        <span className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#4B5563]">
          eventorch
        </span>
      </div>

      <div className="max-w-[932px] mx-auto px-4 py-12">

        {screen === 'loading' && (
          <div className="flex items-center justify-center py-24">
            <span className="inline-block w-6 h-6 border-2 border-[#0A0A0A] border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {screen === 'error' && (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-10 text-center">
            <div className="w-12 h-12 rounded-full bg-red-50 grid place-items-center mx-auto mb-4">
              <Icon name="AlertTriangle" size={20} className="text-red-500" />
            </div>
            <h1 className="text-[17px] font-semibold text-[#111827] mb-2">Link not found</h1>
            <p className="text-[14px] text-[#6B7280] leading-relaxed max-w-sm mx-auto">
              This review link is invalid or has been removed. Please ask your event planner to resend it.
            </p>
          </div>
        )}

        {screen === 'expired' && (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-10 text-center">
            <div className="w-12 h-12 rounded-full bg-amber-50 grid place-items-center mx-auto mb-4">
              <Icon name="Clock" size={20} className="text-amber-500" />
            </div>
            <h1 className="text-[17px] font-semibold text-[#111827] mb-2">Link expired</h1>
            <p className="text-[14px] text-[#6B7280] leading-relaxed max-w-sm mx-auto">
              This review link has expired. Please ask your event planner to send a new review link.
            </p>
          </div>
        )}

        {screen === 'already-decided' && data && (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-10 text-center">
            <div className={`w-12 h-12 rounded-full grid place-items-center mx-auto mb-4 ${
              data.tokenStatus === 'APPROVED' ? 'bg-green-50' : 'bg-amber-50'
            }`}>
              <Icon
                name={data.tokenStatus === 'APPROVED' ? 'Check' : 'AlertTriangle'}
                size={20}
                className={data.tokenStatus === 'APPROVED' ? 'text-green-600' : 'text-amber-500'}
              />
            </div>
            <h1 className="text-[17px] font-semibold text-[#111827] mb-2">
              {data.tokenStatus === 'APPROVED' ? 'Blueprint approved' : 'Changes requested'}
            </h1>
            <p className="text-[14px] text-[#6B7280] leading-relaxed max-w-sm mx-auto">
              {data.tokenStatus === 'APPROVED'
                ? 'You already approved this blueprint. The planning team has been notified.'
                : 'You already submitted your feedback. The planning team has been notified.'}
            </p>
            {data.clientComment && (
              <div className="mt-5 text-left bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl p-4 max-w-sm mx-auto">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#9CA3AF] mb-2">Your feedback</div>
                <p className="text-[13.5px] text-[#374151] leading-relaxed">{data.clientComment}</p>
              </div>
            )}
          </div>
        )}

        {(screen === 'review' || screen === 'confirm-changes') && data && (
          <>
            <div className="mb-5">
              <BigIdeaBlueprintCard
                bigIdea={data.bigIdea}
                onExport={handleExport}
                isExporting={exportingFormat !== null}
              />
              {exportError ? (
                <p className="text-[12.5px] text-red-600 mt-3 mb-0">{exportError}</p>
              ) : null}
            </div>

            {/* Action panel */}
            {screen === 'review' && (
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-sm">
                <h2 className="text-[15px] font-semibold text-[#111827] mb-1">Your response</h2>
                <p className="text-[13.5px] text-[#6B7280] leading-relaxed mb-5">
                  Review the blueprint above, then approve it to advance the plan or request changes if adjustments are needed.
                </p>
                {decision === 'APPROVED' ? (
                  <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-start gap-3 mb-5">
                    <Icon name="Check" size={15} className="text-green-600 mt-0.5 shrink-0" />
                    <p className="text-[13.5px] text-green-800 leading-relaxed">
                      You&apos;re about to <strong>approve</strong> this blueprint. Click confirm to finalise.
                    </p>
                  </div>
                ) : decision === 'CHANGES_REQUESTED' ? (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 mb-5">
                    <Icon name="AlertTriangle" size={15} className="text-amber-600 mt-0.5 shrink-0" />
                    <p className="text-[13.5px] text-amber-800 leading-relaxed">
                      You&apos;re requesting changes. Please describe what needs to be revised below.
                    </p>
                  </div>
                ) : null}

                {decision === 'CHANGES_REQUESTED' && (
                  <textarea
                    className="w-full h-28 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] resize-none focus:outline-none focus:border-[#0A0A0A] mb-4"
                    placeholder="Describe the changes you need — e.g. the theme doesn't align with our brand tone, or the audience definition is too broad…"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                )}

                {error && (
                  <p className="text-[12.5px] text-red-600 mb-3">{error}</p>
                )}

                <div className="flex items-center gap-3">
                  {decision !== 'APPROVED' && (
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => { setDecision('APPROVED'); setError(null); }}
                      className="gap-2"
                    >
                      <Icon name="Check" size={13} />
                      Approve Blueprint
                    </Button>
                  )}
                  {decision === 'APPROVED' && (
                    <Button
                      type="button"
                      variant="primary"
                      disabled={submitting}
                      onClick={handleApprove}
                      className="gap-2"
                    >
                      {submitting
                        ? <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        : <Icon name="Check" size={13} />}
                      {submitting ? 'Confirming…' : 'Confirm Approval'}
                    </Button>
                  )}

                  {decision !== 'CHANGES_REQUESTED' && (
                    <button
                      type="button"
                      onClick={() => { setDecision('CHANGES_REQUESTED'); setError(null); }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E5E7EB] text-[13px] font-medium text-[#374151] hover:bg-[#F9FAFB] transition-colors"
                    >
                      <Icon name="AlertTriangle" size={13} />
                      Request Changes
                    </button>
                  )}
                  {decision === 'CHANGES_REQUESTED' && (
                    <Button
                      type="button"
                      disabled={submitting || !comment.trim()}
                      onClick={handleRequestChanges}
                      className="gap-2"
                      variant="primary"
                    >
                      {submitting
                        ? <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        : <Icon name="AlertTriangle" size={13} />}
                      {submitting ? 'Submitting…' : 'Submit Feedback'}
                    </Button>
                  )}

                  {decision !== null && (
                    <button
                      type="button"
                      className="text-[12.5px] text-[#9CA3AF] hover:text-[#6B7280] transition-colors"
                      onClick={() => { setDecision(null); setComment(''); setError(null); }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {screen === 'done' && (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-10 text-center">
            <div className={`w-14 h-14 rounded-full grid place-items-center mx-auto mb-5 ${
              decision === 'APPROVED' ? 'bg-green-50' : 'bg-amber-50'
            }`}>
              <Icon
                name={decision === 'APPROVED' ? 'Check' : 'AlertTriangle'}
                size={22}
                className={decision === 'APPROVED' ? 'text-green-600' : 'text-amber-500'}
              />
            </div>
            <h1 className="text-[20px] font-semibold text-[#111827] mb-2">
              {decision === 'APPROVED' ? 'Blueprint approved' : 'Feedback submitted'}
            </h1>
            <p className="text-[14px] text-[#6B7280] leading-relaxed max-w-md mx-auto">
              {decision === 'APPROVED'
                ? 'The planning team has been notified. The strategic direction is now locked and planning will advance to the next phase.'
                : 'The planning team has been notified and will review your feedback. Expect a revised blueprint shortly.'}
            </p>
            {data?.eventName && (
              <p className="text-[12px] text-[#9CA3AF] mt-4">{data.eventName}</p>
            )}
          </div>
        )}

        <div className="mt-8 text-center">
          <span className="text-[11px] text-[#9CA3AF]">Powered by <strong className="text-[#6B7280]">eventorch</strong></span>
        </div>
      </div>
    </div>
  );
}
