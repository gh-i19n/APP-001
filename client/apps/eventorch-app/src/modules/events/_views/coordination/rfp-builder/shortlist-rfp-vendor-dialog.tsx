"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/components/alert";
import { Badge } from "@eventorch/ui/components/badge";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { SearchInput } from "@eventorch/ui/lib/inputs";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { feedback } from "@/lib/tools/feedback";
import {
  useCreateProviderMutation,
  useProviderSearch,
  useVendorDiscoverySearch,
} from "../../../hooks/use-providers";
import type {
  VendorDiscoveryResult,
  VendorDiscoverySearchParameters,
} from "../../../types/vendor-discovery";
import { useEventorchDesignData } from "../../dashboards/shared/use-design-dashboard-data";
import { vendorScopeOptions } from "./vendor-scope-options";

interface ShortlistRfpVendorDialogProps {
  readonly open: boolean;
  /** The service requirement this RFP is sourcing; it is not user-selectable. */
  readonly serviceName: string;
  readonly shortlistedProviderIds: readonly string[];
  readonly isPending: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onShortlist: (providerId: string) => void;
}

function ratingText(rating: number | null, reviewCount: number | null) {
  if (rating === null) return "No rating available";
  return `${rating.toFixed(1)}${reviewCount === null ? "" : ` · ${reviewCount.toLocaleString()} reviews`}`;
}

function externalListingKey(supplier: VendorDiscoveryResult) {
  return `${supplier.sourceProvider}:${supplier.sourceId}`;
}

function externalReference(description: string | null) {
  return description?.match(/External listing reference:\s*(.+)$/)?.[1]?.trim();
}

/** Finds an external supplier or an existing vendor, then links it to one RFP. */
export function ShortlistRfpVendorDialog({
  open,
  serviceName,
  shortlistedProviderIds,
  isPending,
  onOpenChange,
  onShortlist,
}: ShortlistRfpVendorDialogProps) {
  const { data: eventWorkspace } = useEventorchDesignData();
  const serviceCategory = useMemo(
    () => vendorScopeOptions([serviceName])[0],
    [serviceName],
  );
  const [location, setLocation] = useState("");
  const [keyword, setKeyword] = useState("");
  const [shortlistedExternalListings, setShortlistedExternalListings] =
    useState<ReadonlySet<string>>(() => new Set());
  const [savingExternalListing, setSavingExternalListing] = useState<
    string | null
  >(null);
  const [submitted, setSubmitted] =
    useState<VendorDiscoverySearchParameters | null>(null);
  const discovery = useVendorDiscoverySearch(
    submitted ?? {
      category: serviceCategory?.discoveryCategory ?? "GENERAL_SERVICE",
      location: "",
    },
    submitted !== null,
  );

  const [search, setSearch] = useState("");
  const createProvider = useCreateProviderMutation();
  const providersQuery = useProviderSearch({
    search: search.trim() || undefined,
    size: 100,
    sort: "updatedAt,desc",
  });
  const providers = useMemo(
    () => providersQuery.data?.content ?? [],
    [providersQuery.data],
  );
  const shortlistedExternalReferences = useMemo(
    () =>
      new Set(
        providers
          .filter((provider) => shortlistedProviderIds.includes(provider.id))
          .map((provider) => externalReference(provider.description))
          .filter((reference): reference is string => Boolean(reference)),
      ),
    [providers, shortlistedProviderIds],
  );

  useEffect(() => {
    if (!open) return;
    setLocation(
      (current) => current || eventWorkspace?.event.venueAddress || "",
    );
  }, [eventWorkspace?.event.venueAddress, open]);

  function submitDiscovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!serviceCategory || !location.trim()) return;
    const fallbackKeyword = [
      "GENERAL_SERVICE",
      "STAFFING",
      "INTERPRETATION",
    ].includes(serviceCategory.discoveryCategory)
      ? serviceName
      : undefined;
    setSubmitted({
      category: serviceCategory.discoveryCategory,
      location: location.trim(),
      keyword: keyword.trim() || fallbackKeyword,
    });
  }

  function saveAndShortlist(supplier: VendorDiscoveryResult) {
    if (!serviceCategory) return;
    const listingKey = externalListingKey(supplier);
    setSavingExternalListing(listingKey);
    createProvider.mutate(
      {
        name: supplier.name,
        category: serviceCategory.providerCategory,
        location: supplier.address || location.trim(),
        contactPhone: supplier.phone ?? undefined,
        description: `Discovered through Geoapify for ${serviceName}. External listing reference: ${supplier.sourceId}`,
      },
      {
        onSuccess: (provider) => {
          setShortlistedExternalListings((current) =>
            new Set(current).add(listingKey),
          );
          onShortlist(provider.id);
          feedback.success(
            `${provider.name} was saved and added to the RFP shortlist`,
          );
        },
        onError: (error) =>
          feedback.error(error, "Unable to save and shortlist this supplier."),
        onSettled: () => setSavingExternalListing(null),
      },
    );
  }

  return (
    <AppDialog
      bodyClassName="overflow-y-hidden"
      className="h-11/12 sm:max-w-3xl"
      description={`Find suppliers for ${serviceName}, then add them to this RFP shortlist.`}
      open={open}
      title="Find and shortlist suppliers"
      onOpenChange={onOpenChange}
    >
      <Tabs className="flex h-full min-h-0 flex-col" defaultValue="discover">
        <TabsList aria-label="Supplier source" className="shrink-0" variant="pill">
          <TabsTrigger value="discover">Discover</TabsTrigger>
          <TabsTrigger value="directory">Vendor directory</TabsTrigger>
        </TabsList>

        <TabsContent className="mt-5 flex min-h-0 flex-1 flex-col" value="discover">
          <section className="shrink-0 rounded-lg border border-border bg-surface-subtle p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <Icon className="mt-0.5 shrink-0 text-primary" name="Briefcase" size={18} />
              <div className="min-w-0">
                <p className="m-0 text-xs font-medium text-foreground-muted">Service requirement</p>
                <h3 className="m-0 mt-1 text-base font-semibold text-foreground">{serviceName}</h3>
                <p className="m-0 mt-1 text-sm text-foreground-muted">
                  Search external listings, then save only the suppliers you want to shortlist for this RFP.
                </p>
              </div>
            </div>
            <form className="mt-5" onSubmit={submitDiscovery}>
              <div className="space-y-2">
                <Label htmlFor="discovery-location">Search location</Label>
                <Input
                  id="discovery-location"
                  onChange={(event) => {
                    setLocation(event.target.value);
                    setSubmitted(null);
                  }}
                  placeholder="City, area, or address"
                  required
                  value={location}
                />
              </div>
              <div className="mt-4 space-y-2">
                <Label htmlFor="discovery-keyword">
                  Refine the search{" "}
                  <span className="font-normal text-foreground-muted">
                    (optional)
                  </span>
                </Label>
                <Input
                  id="discovery-keyword"
                  onChange={(event) => {
                    setKeyword(event.target.value);
                    setSubmitted(null);
                  }}
                  placeholder="For example: corporate gala, outdoor stage, halal"
                  value={keyword}
                />
              </div>
              <div className="mt-5 flex justify-end">
                <MainButton
                  icon={<Icon name="SearchNormal" size={16} />}
                  isLeftIconVisible
                  isLoading={discovery.isFetching}
                  type="submit"
                >
                  Find suppliers
                </MainButton>
              </div>
            </form>
          </section>

          {discovery.isError ? (
            <Alert className="mt-5" variant="destructive">
              <Icon name="Warning2" size={16} />
              <AlertTitle>Supplier search is unavailable</AlertTitle>
              <AlertDescription>
                {discovery.error instanceof Error
                  ? discovery.error.message
                  : "The external listings could not be retrieved. Try again shortly."}
              </AlertDescription>
            </Alert>
          ) : null}
          {!submitted && !discovery.isFetching && !discovery.isError ? (
            <EmptyState
              className="mt-6 flex-1 border border-border"
              description={`Enter a location, then find external listings for ${serviceName}.`}
              icon={<Icon name="SearchNormal" size={20} />}
              title="Ready to find suppliers"
            />
          ) : null}
          {submitted && !discovery.isError ? (
            <section
              aria-busy={discovery.isFetching}
              aria-live="polite"
              className="mt-6 flex min-h-0 flex-1 flex-col"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="m-0 text-sm font-semibold text-foreground">
                  External listings
                </h3>
                <span className="text-xs text-foreground-muted">
                  {discovery.isFetching
                    ? "Searching…"
                    : `${discovery.data?.totalCount ?? 0} found`}
                </span>
              </div>
              {!discovery.data ? (
                <div className="mt-3 space-y-2" role="status">
                  <Skeleton className="h-24 rounded-lg" />
                  <Skeleton className="h-24 rounded-lg" />
                </div>
              ) : discovery.data.content.length === 0 ? (
                <EmptyState
                  className="mt-3 border border-border"
                  description="Try a nearby area or remove the optional search detail."
                  icon={<Icon name="SearchNormal" size={20} />}
                  title="No suppliers found"
                />
              ) : (
                <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {discovery.data.content.map((supplier) => {
                      const listingKey = externalListingKey(supplier);
                      const isShortlisted =
                        shortlistedExternalListings.has(listingKey) ||
                        shortlistedExternalReferences.has(supplier.sourceId);
                      const isSaving = savingExternalListing === listingKey;

                      return (
                        <div
                          className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                          key={listingKey}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="m-0 text-sm font-medium text-foreground">
                                {supplier.name}
                              </p>
                              {isShortlisted ? (
                                <Icon
                                  aria-label="Shortlisted for this RFP"
                                  className="shrink-0 text-success"
                                  name="TickCircle"
                                  size={16}
                                />
                              ) : null}
                            </div>
                            <p className="m-0 mt-1 text-xs text-foreground-muted">
                              {supplier.address || "Address not available"}
                            </p>
                            <p className="m-0 mt-1 inline-flex items-center gap-1 text-xs text-foreground-muted">
                              <Icon name="Star" size={13} />{" "}
                              {ratingText(supplier.rating, supplier.reviewCount)}
                            </p>
                          </div>
                          <MainButton
                            icon={
                              isShortlisted ? (
                                <Icon name="TickCircle" size={15} />
                              ) : undefined
                            }
                            isDisabled={
                              isShortlisted || createProvider.isPending || isPending
                            }
                            isLeftIconVisible={isShortlisted}
                            isLoading={isSaving}
                            onClick={() => saveAndShortlist(supplier)}
                            size="sm"
                            variant="outline"
                          >
                            {isShortlisted ? "Shortlisted" : "Save and shortlist"}
                          </MainButton>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          ) : null}
        </TabsContent>

        <TabsContent className="mt-5 flex min-h-0 flex-1 flex-col" value="directory">
          <SearchInput
            aria-label="Search vendor directory"
            className="shrink-0"
            delay={250}
            onSearch={setSearch}
            placeholder="Search by company name or category"
          />
          {providersQuery.isLoading ? (
            <div className="mt-4 space-y-2">
              <Skeleton className="h-16 rounded-lg" />
              <Skeleton className="h-16 rounded-lg" />
            </div>
          ) : providers.length === 0 ? (
            <EmptyState
              className="mt-4 flex-1 border border-border"
              description={
                search.trim()
                  ? "No registered vendor matches this search. Try another company name or category."
                  : "Create and manage vendor records in Vendors. Registered vendors will be available here to shortlist for this RFP."
              }
              icon={<Icon name="People" size={20} />}
              title={
                search.trim()
                  ? "No matching registered vendors"
                  : "No registered vendors yet"
              }
            />
          ) : (
            <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
              <div className="divide-y divide-border rounded-lg border border-border">
                {providers.map((provider) => {
                  const shortlisted = shortlistedProviderIds.includes(
                    provider.id,
                  );
                  return (
                    <div
                      className="flex items-center justify-between gap-4 px-4 py-3"
                      key={provider.id}
                    >
                      <div>
                        <p className="m-0 text-sm font-medium text-foreground">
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
                        icon={
                          shortlisted ? <Icon name="TickCircle" size={15} /> : undefined
                        }
                        isDisabled={isPending || shortlisted}
                        isLeftIconVisible={shortlisted}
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
            </div>
          )}
        </TabsContent>
      </Tabs>
    </AppDialog>
  );
}
