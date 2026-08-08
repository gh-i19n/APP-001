'use client'

import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { Card } from '@eventorch/ui/components/card'
import { ConfirmDialog } from '@eventorch/ui/components/confirm-dialog'
import { Checkbox } from '@eventorch/ui/components/checkbox'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { cn } from '@eventorch/ui/lib/utils'
import { useState } from 'react'
import { feedback } from '@/lib/tools/feedback'
import type { ClientContact } from '../../types/corporate-planning'
import {
  useAddClientContactMutation,
  type EventClientContact,
} from '../../services/event-client-contact.service'
import {
  ClientContactDialog,
  EMPTY_CONTACT_FORM,
} from './client-contact-dialog'

/**
 * The steps of the share-for-review journey.
 *
 * Modelled explicitly rather than as a set of independent booleans so the flow
 * can only ever be in one valid state, and so returning from a detour (adding
 * a contact) lands the planner back where they were instead of dumping them
 * on the page behind.
 */
type Step =
  | 'closed'
  /** Choosing recipients — or being told there are none yet. */
  | 'recipients'
  /** Detour: adding a contact, which returns to `recipients` when done. */
  | 'addContact'
  /** Final confirmation before anything is sent. */
  | 'confirm'
  /** Terminal success, acknowledged explicitly by the planner. */
  | 'sent'

interface ShareForReviewFlowProperties {
  readonly eventId?: string
  readonly clientContacts: readonly ClientContact[]
  /** Sends the subject to the chosen contact emails. Rejects on failure. */
  readonly onSend: (emails: readonly string[]) => Promise<unknown>
  readonly isSending: boolean
  /** Label for the trigger — varies for a first send vs. a revised version. */
  readonly triggerLabel: string
  /** Explains what the client is being asked to confirm. */
  readonly subjectDescription: string
  /**
   * What is being shared, in lower case, used mid-sentence throughout the
   * journey ("…review this brief", "The brief was sent to…"). Keeps the flow
   * reusable across every artefact that goes out for client approval.
   */
  readonly subjectNoun?: string
  readonly disabled?: boolean
  /**
   * Extra classes for the trigger button, so a caller can control its width or
   * emphasis in context — e.g. a full-width primary CTA on mobile that becomes
   * auto-width on desktop. Merged after the button's own classes via cn().
   */
  readonly triggerClassName?: string
}

/**
 * Guides a planner through sharing the Brief Understanding with client
 * stakeholders for review.
 *
 * This is a *major request lifecycle*: it leaves the application, creates an
 * obligation for someone outside the team, and cannot be silently undone. The
 * flow therefore holds the planner's hand from start to finish rather than
 * exposing a bare multi-select on the page — every step either advances,
 * offers the missing prerequisite, or explains why it stopped:
 *
 *   1. Trigger states the outcome ("Share with client for review").
 *   2. Recipient step. With no contacts saved it explains that and offers the
 *      fix inline instead of dead-ending.
 *   3. Adding a contact is a detour that returns here with the new contact
 *      already selected — the planner never loses their place.
 *   4. An explicit confirmation names exactly who will be emailed.
 *   5. Success is a modal the planner dismisses, not a toast that disappears —
 *      the terminal state of a lifecycle action should be acknowledged.
 *
 * Failures surface as toasts and keep the planner on the step that failed, so
 * the journey can be retried without starting over.
 */
export function ShareForReviewFlow({
  eventId,
  clientContacts,
  onSend,
  isSending,
  triggerLabel,
  subjectDescription,
  subjectNoun = 'brief',
  disabled = false,
  triggerClassName,
}: ShareForReviewFlowProperties) {
  const [step, setStep] = useState<Step>('closed')
  const [selectedEmails, setSelectedEmails] = useState<readonly string[]>([])
  const [sentTo, setSentTo] = useState<readonly string[]>([])
  const [sending, setSending] = useState(false)
  const addContact = useAddClientContactMutation(eventId ?? '')

  const selectedContacts = clientContacts.filter((contact) =>
    selectedEmails.includes(contact.email),
  )

  /** Resets to a clean journey so a later share does not inherit this one. */
  function close() {
    setStep('closed')
    setSelectedEmails([])
  }

  function toggle(email: string) {
    setSelectedEmails((previous) =>
      previous.includes(email)
        ? previous.filter((candidate) => candidate !== email)
        : [...previous, email],
    )
  }

  /**
   * Saves a new contact and returns to the recipient step with it already
   * ticked — the planner added it in order to send to it, so selecting it
   * again would be busywork.
   */
  function saveContact(values: {
    readonly name: string
    readonly email: string
    readonly role: string
  }) {
    addContact.mutate(values, {
      onSuccess: (contact: EventClientContact) => {
        setSelectedEmails((previous) => [...previous, contact.email])
        setStep('recipients')
        feedback.success(`${contact.name} added as a client contact`)
      },
      onError: (error) =>
        feedback.error(
          error,
          'The client contact could not be added. Check the details and try again.',
        ),
    })
  }

  /**
   * Sends, then hands the planner a terminal state they must acknowledge.
   *
   * `sending` is tracked locally rather than read from the caller's mutation
   * flag: `onSend` is an arbitrary promise (it may chain several requests), so
   * only this function knows the true window during which work is in flight.
   * Without it the confirm button sat disabled with no spinner, which reads as
   * a frozen dialog rather than a working one.
   */
  async function send() {
    setSending(true)
    try {
      await onSend(selectedEmails)
      setSentTo(selectedContacts.map((contact) => contact.name))
      setStep('sent')
    } catch (error) {
      // Stay on the confirmation step so the planner can retry without
      // rebuilding their recipient selection.
      feedback.error(
        error,
        `Unable to send the ${subjectNoun} for client review.`,
      )
    } finally {
      setSending(false)
    }
  }

  const hasContacts = clientContacts.length > 0

  return (
    <>
      <MainButton
        className={cn(triggerClassName)}
        isDisabled={disabled}
        onClick={() => setStep('recipients')}
        size="default"
        type="button"
        variant="primary"
      >
        <Icon className="mr-2" name="ExternalLink" size={14} />
        {triggerLabel}
      </MainButton>

      {/* Step 2 — choose recipients, or be shown the way to create one. */}
      <AppDialog
        className="sm:max-w-lg"
        description={subjectDescription}
        footer={
          <div className="flex justify-end gap-2">
            <MainButton onClick={close} type="button" variant="outline">
              Cancel
            </MainButton>
            {hasContacts ? (
              <MainButton
                isDisabled={selectedEmails.length === 0}
                onClick={() => setStep('confirm')}
                type="button"
                variant="primary"
              >
                Continue
              </MainButton>
            ) : (
              <MainButton
                isDisabled={!eventId}
                onClick={() => setStep('addContact')}
                type="button"
                variant="primary"
              >
                Add a client contact
              </MainButton>
            )}
          </div>
        }
        onOpenChange={(open) => !open && close()}
        open={step === 'recipients'}
        title="Share for client review"
      >
        {hasContacts ? (
          <div className="space-y-2">
            <p className="m-0 text-xs font-medium text-foreground-muted">
              Select recipients
            </p>
            {clientContacts.map((contact) => {
              const checked = selectedEmails.includes(contact.email)
              return (
                <Card
                  className={cn(
                    'cursor-pointer flex-row items-center gap-3 px-3 py-2.5',
                    checked && 'border-primary',
                  )}
                  key={contact.email}
                  onClick={() => toggle(contact.email)}
                  role="button"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => toggle(contact.email)}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-foreground">
                      {contact.name}
                    </span>
                    <span className="block truncate text-xs text-foreground-muted">
                      {contact.email}
                      {contact.role ? ` · ${contact.role}` : ''}
                    </span>
                  </span>
                </Card>
              )
            })}
            <MainButton
              className="px-0"
              isDisabled={!eventId}
              onClick={() => setStep('addContact')}
              size="sm"
              type="button"
              variant="link"
            >
              + Add another client contact
            </MainButton>
          </div>
        ) : (
          /*
            The empty state is the reason this flow exists. Rather than a
            disabled control with no explanation, it names the blocker and
            offers the exact action that clears it.
          */
          <div className="py-2 text-center">
            <Icon
              className="mx-auto mb-3 text-foreground-muted"
              name="Users"
              provider="lucide"
              size={28}
            />
            <p className="m-0 text-sm font-medium text-foreground">
              No client contacts on this event yet
            </p>
            <p className="mx-auto m-0 mt-1 max-w-sm text-sm text-foreground-muted">
              Add the client stakeholder responsible for confirming this{' '}
              {subjectNoun}. You can add more before sending.
            </p>
          </div>
        )}
      </AppDialog>

      {/* Step 3 — the detour, which returns to the recipient step. */}
      <ClientContactDialog
        initial={EMPTY_CONTACT_FORM}
        onOpenChange={(open) => !open && setStep('recipients')}
        onSave={saveContact}
        open={step === 'addContact'}
        saving={addContact.isPending}
      />

      {/* Step 4 — name exactly who is about to be emailed. */}
      <ConfirmDialog
        confirmLabel={`Send to ${selectedContacts.length} ${
          selectedContacts.length === 1 ? 'client' : 'clients'
        }`}
        description={`${selectedContacts
          .map((contact) => contact.name)
          .join(', ')} will receive a secure link to review this ${subjectNoun}.`}
        isPending={sending || isSending}
        onConfirm={send}
        // Dismissal is ignored while sending so the planner cannot escape the
        // dialog into an unknown state mid-request.
        onOpenChange={(open) => !open && !sending && setStep('recipients')}
        open={step === 'confirm'}
        pendingLabel="Sending…"
        title="Send for client review?"
      />

      {/* Step 5 — terminal state, acknowledged rather than auto-dismissed. */}
      <AppDialog
        className="sm:max-w-md"
        footer={
          <div className="flex justify-end">
            <MainButton onClick={close} type="button" variant="primary">
              Done
            </MainButton>
          </div>
        }
        onOpenChange={(open) => !open && close()}
        open={step === 'sent'}
        title="Sent for client review"
      >
        <div className="py-2 text-center">
          <Icon
            className="mx-auto mb-3 text-success"
            name="CheckCircle2"
            provider="lucide"
            size={32}
          />
          <p className="m-0 text-sm text-foreground">
            The {subjectNoun} was sent to {sentTo.join(', ')}.
          </p>
          <p className="m-0 mt-1 text-sm text-foreground-muted">
            You will see their response here once they confirm or request
            changes.
          </p>
        </div>
      </AppDialog>
    </>
  )
}
