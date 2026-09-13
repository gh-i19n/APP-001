"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Badge } from "@eventorch/ui/components/badge";
import { MainButton } from "@eventorch/ui/lib/button";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { useMemo, useState } from "react";
import { feedback } from "@/lib/tools/feedback";
import {
  useCreateProviderMutation,
  useProviderSearch,
} from "../../../hooks/use-providers";
import {
  providerCategoryOptions,
  type ProviderCategory,
} from "../../../types/orchestration";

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
  const [newName, setNewName] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newCategory, setNewCategory] = useState<ProviderCategory>("OTHER");
  const createProvider = useCreateProviderMutation();
  const providersQuery = useProviderSearch({
    search: search.trim() || undefined,
    size: 10,
    sort: "updatedAt,desc",
  });
  const providers = useMemo(
    () => providersQuery.data?.content ?? [],
    [providersQuery.data],
  );

  function createAndShortlist() {
    if (!newName.trim() || !newLocation.trim()) return;
    createProvider.mutate(
      {
        name: newName.trim(),
        category: newCategory,
        location: newLocation.trim(),
      },
      {
        onSuccess: (provider) => {
          onShortlist(provider.id);
          setNewName("");
          setNewLocation("");
          setNewCategory("OTHER");
          feedback.success("Vendor created and added to the shortlist");
        },
        onError: (error) => feedback.error(error, "Unable to create the vendor."),
      },
    );
  }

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
            {providers.length === 0 ? (
              <div className="space-y-4 p-4">
                <div>
                  <p className="m-0 text-sm font-medium text-foreground">
                    No matching vendor is in the directory
                  </p>
                  <p className="m-0 mt-1 text-xs text-foreground-muted">
                    Add the vendor once, then it will be available for future RFPs.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="new-vendor-name">Vendor name</Label>
                    <Input
                      id="new-vendor-name"
                      value={newName}
                      onChange={(event) => setNewName(event.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-vendor-location">Location</Label>
                    <Input
                      id="new-vendor-location"
                      value={newLocation}
                      onChange={(event) => setNewLocation(event.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select
                    value={newCategory}
                    onValueChange={(value) => setNewCategory(value as ProviderCategory)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {providerCategoryOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <MainButton
                  isDisabled={
                    createProvider.isPending ||
                    isPending ||
                    !newName.trim() ||
                    !newLocation.trim()
                  }
                  isLoading={createProvider.isPending}
                  onClick={createAndShortlist}
                >
                  Create and shortlist vendor
                </MainButton>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </AppDialog>
  );
}
