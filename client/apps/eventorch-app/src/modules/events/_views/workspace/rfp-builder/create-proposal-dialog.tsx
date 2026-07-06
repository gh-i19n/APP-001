"use client";

import { useMemo, useState } from "react";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useProviderSearch } from "../../../hooks/use-providers";
import type { ProviderApiItem } from "../../../types/orchestration";

interface InviteVendorDialogProperties {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly isPending: boolean;
  readonly onInvite: (provider: ProviderApiItem) => void;
}

export function InviteVendorDialog({
  open,
  onClose,
  isPending,
  onInvite,
}: InviteVendorDialogProperties) {
  const [search, setSearch] = useState("");
  const { data, isLoading } = useProviderSearch({
    search: search.trim() || undefined,
    size: 8,
    sort: "updatedAt,desc",
  });

  const providers = useMemo(() => data?.content ?? [], [data]);

  return (
    <AppDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setSearch("");
          onClose();
        }
      }}
      title="Invite vendor"
      footer={
        <div className="flex justify-end">
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1">
        <div className="space-y-1.5">
          <label
            className="text-xs font-medium text-ink-4"
            htmlFor="vendor-search"
          >
            Search providers
          </label>
          <Input
            id="vendor-search"
            placeholder="Search by vendor name or category"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="rounded-xl border border-rule bg-paper">
          {isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-16 rounded-lg" />
              ))}
            </div>
          ) : providers.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-ink-4">
              No providers match this search yet.
            </div>
          ) : (
            <div className="divide-y divide-rule">
              {providers.map((provider) => {
                const canInvite = Boolean(provider.contactPhone);
                return (
                  <div
                    key={provider.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-ink">
                          {provider.name}
                        </p>
                        <Badge className="text-xs" variant="secondary">
                          {provider.category}
                        </Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 text-xs text-ink-5">
                        {provider.contactEmail ? (
                          <span>{provider.contactEmail}</span>
                        ) : null}
                        {provider.contactPhone ? (
                          <span>{provider.contactPhone}</span>
                        ) : null}
                        {!provider.contactPhone ? (
                          <span className="text-danger">
                            Add a phone number before inviting this vendor
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <Button
                      type="button"
                      disabled={isPending || !canInvite}
                      onClick={() => onInvite(provider)}
                    >
                      {isPending ? (
                        "Sending…"
                      ) : (
                        <>
                          <Icon name="Send" size={14} className="mr-1.5" />
                          Invite
                        </>
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppDialog>
  );
}
