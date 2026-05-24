'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { useCreateBriefMutation, useRunExtractionMutation, useClassifyBriefMutation, useNormalizeBriefMutation, useGeneratePlanMutation } from '../hooks/use-corporate-plan';
import { useCreateEventMutation } from '../hooks/use-planner-event';
import { readBriefFile } from '../lib/brief-file-reader';

interface Props {
  readonly onProcessingChange?: (processing: boolean) => void;
  readonly compact?: boolean;
}

export function PlanEnginePrompt({ onProcessingChange, compact }: Props) {
  const router = useRouter();
  const [brief, setBrief] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState<{ name: string; content: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const createBrief = useCreateBriefMutation();
  const runExtraction = useRunExtractionMutation();
  const classify = useClassifyBriefMutation();
  const normalize = useNormalizeBriefMutation();
  const generatePlan = useGeneratePlanMutation();
  const createEvent = useCreateEventMutation();

  const combinedBrief = (() => {
    const fileText = uploadedFiles.map(f => `[File: ${f.name}]\n${f.content}`).join('\n\n');
    return brief.trim() ? (fileText ? brief.trim() + '\n\n' + fileText : brief.trim()) : fileText;
  })();

  const setProcessingState = (value: boolean) => {
    setProcessing(value);
    onProcessingChange?.(value);
  };

  const handleSubmit = async () => {
    if (!combinedBrief.trim() || processing) return;
    setError(null);
    setProcessingState(true);

    try {
      const eventName = brief.trim().split('\n')[0].slice(0, 100)
        || uploadedFiles[0]?.name?.replace(/\.[^.]+$/, '')
        || 'New Corporate Event';

      const event = await createEvent.mutateAsync({
        name: eventName,
        eventType: 'CORPORATE_EVENT',
      });

      const createdBrief = await createBrief.mutateAsync({
        rawText: combinedBrief.trim(),
        sourceType: uploadedFiles.length > 0 ? 'UPLOADED' : 'PASTED',
        eventId: event.id,
      });

      const extResult = await runExtraction.mutateAsync(createdBrief.id);

      if (extResult.status === 'FAILED_EXTRACTION') {
        setError('Could not extract information from the brief. Please try again with more detail.');
        setProcessingState(false);
        return;
      }

      const clsResult = await classify.mutateAsync(createdBrief.id);

      if (!clsResult.isCorporateEvent) {
        setError(clsResult.rejectionMessage ?? 'This brief does not describe a corporate event.');
        setProcessingState(false);
        return;
      }

      await normalize.mutateAsync(createdBrief.id);

      const planId = clsResult.planId || createdBrief.id;
      await generatePlan.mutateAsync(planId);

      router.push(`/events/${event.id}/planning`);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate plan');
      setProcessingState(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setError(null);
    for (let i = 0; i < files.length; i++) {
      try {
        const result = await readBriefFile(files[i]);
        setUploadedFiles(prev => [...prev, { name: files[i].name, content: result.content }]);
      } catch {
        setError(`Could not read ${files[i].name}`);
      }
    }
    e.target.value = '';
  };

  if (processing) {
    return (
      <div className={`flex flex-col items-center justify-center ${compact ? 'py-6' : 'py-12'}`}>
        <div className="flex items-center gap-3 text-muted-foreground">
          <Icon name="Loader2" size={20} className="animate-spin" />
          <span className="text-sm">Generating your event plan...</span>
        </div>
        <p className="mt-2 text-xs text-muted-foreground/70">
          Extracting facts, classifying event type, building workstreams and services
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-lg transition-all focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20">
        {uploadedFiles.length > 0 && (
          <div className="flex flex-wrap gap-2 border-b border-border px-4 pt-3 pb-2">
            {uploadedFiles.map((file, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-xs">
                <Icon name="FileText" size={14} />
                <span className="max-w-[140px] truncate">{file.name}</span>
                <button className="ml-0.5 text-muted-foreground hover:text-foreground" onClick={() => setUploadedFiles(prev => prev.filter((_, idx) => idx !== i))}>&times;</button>
              </span>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          className="block w-full resize-none bg-transparent px-4 pt-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          onChange={(e) => setBrief(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Describe your corporate event...&#10;&#10;e.g. Annual Tech Summit, Sept 18-19 at Grand Hotel London. 450 senior leaders. Budget £380k. Key objectives: leadership alignment, strategy rollout."
          rows={compact ? 3 : 4}
          style={{ minHeight: compact ? '72px' : '96px' }}
          value={brief}
        />

        <div className="flex items-center justify-between border-t border-border px-3 py-2">
          <div className="flex items-center gap-1">
            <Button className="size-8 rounded-lg p-0" disabled={processing} onClick={() => document.getElementById('plan-engine-file-input')?.click()} size="sm" variant="ghost" title="Attach files">
              <Icon name="Upload" size={18} />
            </Button>
            <input accept=".txt,.md,.pdf,.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf" className="hidden" id="plan-engine-file-input" multiple onChange={handleFile} type="file" />
            <span className="text-xs text-muted-foreground pl-1 hidden sm:inline">Attach PDF, DOCX, TXT</span>
          </div>
          <Button className="size-9 rounded-xl p-0" disabled={!combinedBrief.trim() || processing} onClick={handleSubmit} size="sm" variant="primary">
            <Icon name="ChevronRight" size={16} />
          </Button>
        </div>
      </div>

      {error && (
        <p className="mt-3 text-center text-xs text-destructive">{error}</p>
      )}
    </div>
  );
}
