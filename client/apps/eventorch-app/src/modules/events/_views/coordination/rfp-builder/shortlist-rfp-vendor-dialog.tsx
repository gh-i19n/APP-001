"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Badge } from "@eventorch/ui/components/badge";
import { MainButton } from "@eventorch/ui/lib/button";
import { Input } from "@eventorch/ui/components/input";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { useMemo, useState } from "react";
import { useProviderSearch } from "../../../hooks/use-providers";

interface ShortlistRfpVendorDialogProps {
  readonly open: boolean;
  readonly shortlistedProviderIds: readonly string[];
  readonly isPending: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onShortlist: (providerId: string) => void;
}

/** Lets a planner shortlist companies from the provider directory for one RFP. */
export function ShortlistRfpVendorDialog({
  open,
  shortlistedProviderIds,
  isPending,
  onOpenChange,
  onShortlist,
}: ShortlistRfpVendorDialogProps) {
  const [search, setSearch] = useState("");
  const providersQuery = useProviderSearch({
    search: search.trim() || undefined,
    size: 10,
    sort: "updatedAt,desc",
  });
  const providers = useMemo(
    () => providersQuery.data?.content ?? [],
    [providersQuery.data],
  );

  return (
    <AppDialog
      className="sm:max-w-2xl"
      open={open}
      title="Shortlist vendors"
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <Input
          aria-label="Search vendor directory"
          placeholder="Search by company name or category"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {providersQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-16 rounded-lg" />
            <Skeleton className="h-16 rounded-lg" />
          </div>
        ) : (
          <div className="divide-y divide-rule rounded-lg border border-border">
            {providers.map((provider) => {
              const shortlisted = shortlistedProviderIds.includes(provider.id);
              return (
                <div
                  className="flex items-center justify-between gap-4 px-4 py-3"
                  key={provider.id}
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {provider.name}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge variant="secondary">{provider.category}</Badge>
                      <span className="text-xs text-foreground-muted">
                        {provider.location}
                      </span>
                    </div>
                  </div>
                  <MainButton
                    isDisabled={isPending || shortlisted}
                    size="sm"
                    variant="outline"
                    onClick={() => onShortlist(provider.id)}
                  >
                    {shortlisted ? "Shortlisted" : "Add to shortlist"}
                  </MainButton>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppDialog>
  );
}
