'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@eventorch/ui/components/dialog';
import { useCreateServiceRequirementMutation } from '../../../hooks/use-corporate-plan';
import { AddServiceForm } from '../../planning/add-service-form';
import type { WorkstreamOption } from '../../planning/service-edit-form';

interface CreateServiceModalProperties {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly planId?: string;
  readonly eventId?: string;
  readonly defaultWorkstreamId?: string | null;
  readonly workstreams: readonly WorkstreamOption[];
}

export function CreateServiceModal({
  open,
  onOpenChange,
  planId,
  eventId,
  defaultWorkstreamId,
  workstreams,
}: CreateServiceModalProperties) {
  const createService = useCreateServiceRequirementMutation(planId, eventId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-paper border-rule max-w-md p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-5 py-4 border-b border-rule bg-eo-card">
          <DialogTitle className="text-[13px] font-semibold text-ink leading-none">
            Create a service
          </DialogTitle>
        </DialogHeader>
        <div className="px-5 py-4">
          <AddServiceForm
            workstreams={workstreams}
            defaultWorkstreamId={defaultWorkstreamId ?? null}
            saving={createService.isPending}
            onCancel={() => onOpenChange(false)}
            onSubmit={(values) =>
              createService.mutate(
                {
                  serviceName: values.serviceName,
                  workstreamId: values.workstreamId,
                  priority: values.priority,
                  category: values.category,
                  timing: values.timing,
                  description: values.description,
                  ownerRole: values.ownerRole,
                },
                { onSuccess: () => onOpenChange(false) },
              )
            }
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
