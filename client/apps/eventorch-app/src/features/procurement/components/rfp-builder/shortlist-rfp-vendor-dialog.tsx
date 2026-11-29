"use client";

import { useEventorchDesignData } from "@/features/event-workspace/hooks/use-design-dashboard-data";
import { vendorScopeOptions } from "@/features/procurement/utilities/rfp-builder/vendor-scope-options";
import {
  useCreateProviderMutation,
  useProviderSearch,
  useRegisteredSupplierSearch,
  useSaveRegisteredSupplierMutation,
  useUpdateProviderContactMutation,
  useVendorDiscoverySearch,
} from "@/features/suppliers/hooks/use-providers";
import { feedback } from "@/infrastructure/services/feedback";
import { providerCategoryLabels } from "@eventorch/api/contracts/orchestration";
import type {
  VendorDiscoveryResult,
  VendorDiscoverySearchParameters,
} from "@eventorch/api/contracts/vendor-discovery";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { SearchInput } from "@eventorch/ui/components/inputs/index";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import { FormControl, FormControlLabel } from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  WorkspaceTabs,
  WorkspaceTabPanel,
  WorkspaceTabList,
  WorkspaceTab,
} from "@eventorch/ui/components/workspace-tabs";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";

interface ShortlistRfpVendorDialogProps {
  readonly open: boolean;
  /** The service requirement this RFP is sourcing; it is not user-selectable. */
  readonly serviceName: string;
  readonly shortlistedProviderIds: readonly string[];
  readonly removableProviderIds: readonly string[];
  readonly onOpenChange: (open: boolean) => void;
  readonly onShortlist: (providerId: string) => Promise<unknown>;
  readonly onRemove: (providerId: string) => Promise<unknown>;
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
  removableProviderIds,
  onOpenChange,
  onShortlist,
  onRemove,
}: ShortlistRfpVendorDialogProps) {
  const { data: eventWorkspace } = useEventorchDesignData();
  const serviceCategory = useMemo(
    () => vendorScopeOptions([serviceName])[0],
    [serviceName],
  );
  const [location, setLocation] = useState("");
  const [keyword, setKeyword] = useState("");
  const [shortlistedExternalListings, setShortlistedExternalListings] =
    useState<ReadonlyMap<string, string>>(() => new Map());
  const [savingExternalListings, setSavingExternalListings] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [savingRegisteredSuppliers, setSavingRegisteredSuppliers] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [shortlistingProviders, setShortlistingProviders] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [removingProviders, setRemovingProviders] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [contactCaptureListingKey, setContactCaptureListingKey] = useState<
    string | null
  >(null);
  const contactCaptureListingKeyRef = useRef<string | null>(null);
  const [externalContactEmail, setExternalContactEmail] = useState("");
  const [externalContactPhone, setExternalContactPhone] = useState("");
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
  const [registeredSearch, setRegisteredSearch] = useState("");
  const registeredSuppliers = useRegisteredSupplierSearch(
    registeredSearch.trim(),
    serviceCategory?.providerCategory,
  );
  const saveRegisteredSupplier = useSaveRegisteredSupplierMutation();
  const [editingContactProviderId, setEditingContactProviderId] = useState<
    string | null
  >(null);
  const [contactEmailDraft, setContactEmailDraft] = useState("");
  const [contactPhoneDraft, setContactPhoneDraft] = useState("");
  const createProvider = useCreateProviderMutation();
  const updateProviderContact = useUpdateProviderContactMutation();
  const providersQuery = useProviderSearch({
    search: search.trim() || undefined,
    category: serviceCategory?.providerCategory,
    size: 100,
    sort: "updatedAt,desc",
  });
  const providers = useMemo(
    () => providersQuery.data?.content ?? [],
    [providersQuery.data],
  );
  const shortlistedExternalProviderByReference = useMemo(
    () =>
      new Map(
        providers
          .filter((provider) => shortlistedProviderIds.includes(provider.id))
          .map(
            (provider) =>
              [externalReference(provider.description), provider.id] as const,
          )
          .filter((entry): entry is readonly [string, string] =>
            Boolean(entry[0]),
          ),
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

  async function addProviderToShortlist(providerId: string) {
    setShortlistingProviders((current) => new Set(current).add(providerId));
    try {
      await onShortlist(providerId);
    } finally {
      setShortlistingProviders((current) => {
        const next = new Set(current);
        next.delete(providerId);
        return next;
      });
    }
  }

  async function removeProviderFromShortlist(
    providerId: string,
    providerName: string,
  ) {
    setRemovingProviders((current) => new Set(current).add(providerId));
    try {
      await onRemove(providerId);
      setShortlistedExternalListings((current) => {
        const next = new Map(current);
        for (const [key, listedProviderId] of next) {
          if (listedProviderId === providerId) next.delete(key);
        }
        return next;
      });
      feedback.success(`${providerName} was removed from the shortlist.`);
    } catch (error) {
      feedback.error(
        error,
        "Unable to remove this supplier from the shortlist.",
      );
    } finally {
      setRemovingProviders((current) => {
        const next = new Set(current);
        next.delete(providerId);
        return next;
      });
    }
  }

  async function saveAndShortlist(
    event: FormEvent<HTMLFormElement>,
    supplier: VendorDiscoveryResult,
  ) {
    event.preventDefault();
    if (!serviceCategory) return;
    const listingKey = externalListingKey(supplier);
    setSavingExternalListings((current) => new Set(current).add(listingKey));
    try {
      const provider = await createProvider.mutateAsync({
        name: supplier.name,
        category: serviceCategory.providerCategory,
        location: supplier.address || location.trim(),
        contactPhone: externalContactPhone.trim() || undefined,
        contactEmail: externalContactEmail.trim() || undefined,
        description: `Discovered through Geoapify for ${serviceName}. External listing reference: ${supplier.sourceId}`,
      });
      await addProviderToShortlist(provider.id);
      setShortlistedExternalListings((current) =>
        new Map(current).set(listingKey, provider.id),
      );
      if (contactCaptureListingKeyRef.current === listingKey) {
        contactCaptureListingKeyRef.current = null;
        setContactCaptureListingKey(null);
        setExternalContactEmail("");
        setExternalContactPhone("");
      }
      feedback.success(
        provider.contactEmail || provider.contactPhone
          ? `${provider.name} was saved with contact details and added to the RFP shortlist`
          : `${provider.name} was added to the shortlist. Add a contact route before outreach.`,
      );
    } catch (error) {
      feedback.error(error, "Unable to save and shortlist this supplier.");
    } finally {
      setSavingExternalListings((current) => {
        const next = new Set(current);
        next.delete(listingKey);
        return next;
      });
    }
  }

  function beginContactEdit(
    providerId: string,
    email: string | null,
    phone: string | null,
  ) {
    setEditingContactProviderId(providerId);
    setContactEmailDraft(email ?? "");
    setContactPhoneDraft(phone ?? "");
  }

  async function saveProviderContact(
    event: FormEvent<HTMLFormElement>,
    providerId: string,
    providerName: string,
  ) {
    event.preventDefault();
    const contactEmail = contactEmailDraft.trim();
    const contactPhone = contactPhoneDraft.trim();
    if (!contactEmail && !contactPhone) {
      feedback.error(
        new Error(
          "Add an email address or phone number to save a contact route.",
        ),
        "Contact details are still missing.",
      );
      return;
    }

    try {
      await updateProviderContact.mutateAsync({
        providerId,
        payload: {
          contactEmail: contactEmail || undefined,
          contactPhone: contactPhone || undefined,
        },
      });
      setEditingContactProviderId(null);
      feedback.success(`${providerName}'s contact details were saved.`);
    } catch (error) {
      feedback.error(error, "Unable to save supplier contact details.");
    }
  }

  async function shortlistRegistered(supplierOrganizationId: string) {
    setSavingRegisteredSuppliers((current) =>
      new Set(current).add(supplierOrganizationId),
    );
    try {
      const provider = await saveRegisteredSupplier.mutateAsync(
        supplierOrganizationId,
      );
      await addProviderToShortlist(provider.id);
      feedback.success(`${provider.name} was added to the shortlist.`);
    } catch (error) {
      feedback.error(error, "Unable to shortlist this registered supplier.");
    } finally {
      setSavingRegisteredSuppliers((current) => {
        const next = new Set(current);
        next.delete(supplierOrganizationId);
        return next;
      });
    }
  }

  async function shortlistProvider(providerId: string, providerName: string) {
    try {
      await addProviderToShortlist(providerId);
      feedback.success(`${providerName} was added to the shortlist.`);
    } catch (error) {
      feedback.error(error, "Unable to shortlist this supplier.");
    }
  }

  return (
    <AppDialog
      bodyClassName="overflow-y-hidden"
      className="h-11/12 sm:max-w-3xl"
      description={`Add suppliers for ${serviceName}. You can remove a supplier until an invitation is sent.`}
      open={open}
      title="Find and shortlist suppliers"
      onOpenChange={onOpenChange}
    >
      <WorkspaceTabs className="flex h-full min-h-0 flex-col" defaultValue="registered">
        <WorkspaceTabList
          aria-label="Supplier source"
          className="shrink-0"
          variant="pill"
        >
          <WorkspaceTab value="registered">Eventorch suppliers</WorkspaceTab>
          <WorkspaceTab value="directory">Our suppliers</WorkspaceTab>
          <WorkspaceTab value="discover">External search</WorkspaceTab>
        </WorkspaceTabList>

        <WorkspaceTabPanel
          className="mt-5 flex min-h-0 flex-1 flex-col"
          value="registered"
        >
          <div className="mb-4">
            <h3 className="m-0 text-base font-semibold">
              Registered suppliers
            </h3>
            <p className="m-0 mt-1 text-sm text-foreground-muted">
              Business details are provided by suppliers on Eventorch. Select
              one to add it to this request.
            </p>
          </div>
          <SearchInput
            aria-label="Search registered suppliers"
            className="shrink-0"
            delay={250}
            onSearch={setRegisteredSearch}
            placeholder="Search registered suppliers"
          />
          {registeredSuppliers.isLoading ? (
            <div
              className="mt-4 space-y-3"
              role="status"
              aria-label="Loading registered suppliers"
            >
              <LoadingSkeleton className="h-20 rounded-lg" />
              <LoadingSkeleton className="h-20 rounded-lg" />
            </div>
          ) : registeredSuppliers.isError ? (
            <InlineNotice className="mt-4" tone="danger" role="alert">
              <Icon name="Warning2" size={16} />
              <InlineNoticeTitle>Registered suppliers are unavailable</InlineNoticeTitle>
              <InlineNoticeDescription>
                Try again shortly or use your saved suppliers.
              </InlineNoticeDescription>
            </InlineNotice>
          ) : registeredSuppliers.data?.length === 0 ? (
            <EmptyState
              className="mt-4 flex-1 border border-border"
              description={
                registeredSearch.trim()
                  ? "Try a different name or search external listings."
                  : "No suppliers have registered in this category yet. You can use your saved suppliers or external search."
              }
              icon={<Icon name="People" size={20} />}
              title="No registered suppliers found"
            />
          ) : (
            <div className="mt-4 min-h-0 flex-1 overflow-y-auto rounded-lg border border-border">
              {registeredSuppliers.data?.map((supplier) => {
                const linked = providers.find(
                  (provider) =>
                    provider.supplierOrganizationId === supplier.organizationId,
                );
                const shortlisted = linked
                  ? shortlistedProviderIds.includes(linked.id)
                  : false;
                const canRemove = linked
                  ? removableProviderIds.includes(linked.id)
                  : false;
                const isAdding = savingRegisteredSuppliers.has(
                  supplier.organizationId,
                );
                const isRemoving = linked
                  ? removingProviders.has(linked.id)
                  : false;
                return (
                  <div
                    className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between"
                    key={supplier.organizationId}
                  >
                    <div className="min-w-0">
                      <p className="m-0 text-sm font-semibold text-foreground">
                        {supplier.businessName}
                      </p>
                      <p className="m-0 mt-1 text-sm text-foreground-muted">
                        {supplier.location}
                      </p>
                      {supplier.description ? (
                        <p className="m-0 mt-2 max-w-xl text-sm text-foreground">
                          {supplier.description}
                        </p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                        <a
                          className="inline-flex items-center gap-1.5 underline underline-offset-2"
                          href={`mailto:${supplier.contactEmail}`}
                        >
                          <Icon name="Sms" size={15} />
                          {supplier.contactEmail}
                        </a>
                        <a
                          className="inline-flex items-center gap-1.5 underline underline-offset-2"
                          href={`tel:${supplier.contactPhone}`}
                        >
                          <Icon name="Call" size={15} />
                          {supplier.contactPhone}
                        </a>
                      </div>
                    </div>
                    <ActionButton
                      type="button"
                      isDisabled={
                        isAdding || isRemoving || (shortlisted && !canRemove)
                      }
                      isLoading={isAdding || isRemoving}
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        shortlisted && linked
                          ? removeProviderFromShortlist(
                              linked.id,
                              supplier.businessName,
                            )
                          : shortlistRegistered(supplier.organizationId)
                      }
                    >
                      {shortlisted
                        ? canRemove
                          ? "Remove from shortlist"
                          : "Already in request"
                        : "Add to shortlist"}
                    </ActionButton>
                  </div>
                );
              })}
            </div>
          )}
        </WorkspaceTabPanel>

        <WorkspaceTabPanel
          className="mt-5 flex min-h-0 flex-1 flex-col"
          value="discover"
        >
          <section className="shrink-0 rounded-lg border border-border bg-surface-subtle p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <Icon
                className="mt-0.5 shrink-0 text-primary"
                name="Briefcase"
                size={18}
              />
              <div className="min-w-0">
                <p className="m-0 text-xs font-medium text-foreground-muted">
                  Service requirement
                </p>
                <h3 className="m-0 mt-1 text-base font-semibold text-foreground">
                  {serviceName}
                </h3>
                <p className="m-0 mt-1 text-sm text-foreground-muted">
                  Search public listings. Available contact details vary; add an
                  email or phone before outreach.
                </p>
              </div>
            </div>
            <form className="mt-5" onSubmit={submitDiscovery}>
              <FormControl>
                <FormControlLabel htmlFor="discovery-location">
                  Search location
                </FormControlLabel>
                <TextInput
                  id="discovery-location"
                  onChange={(event) => {
                    setLocation(event.target.value);
                    setSubmitted(null);
                  }}
                  placeholder="City, area, or address"
                  required
                  value={location}
                />
              </FormControl>
              <FormControl className="mt-4">
                <FormControlLabel htmlFor="discovery-keyword">
                  Refine the search{" "}
                  <span className="font-normal text-foreground-muted">
                    (optional)
                  </span>
                </FormControlLabel>
                <TextInput
                  id="discovery-keyword"
                  onChange={(event) => {
                    setKeyword(event.target.value);
                    setSubmitted(null);
                  }}
                  placeholder="For example: corporate gala, outdoor stage, halal"
                  value={keyword}
                />
              </FormControl>
              <div className="mt-5 flex justify-end">
                <ActionButton
                  icon={<Icon name="SearchNormal" size={16} />}
                  isLeftIconVisible
                  isLoading={discovery.isFetching}
                  type="submit"
                >
                  Find suppliers
                </ActionButton>
              </div>
            </form>
          </section>

          {discovery.isError ? (
            <InlineNotice className="mt-5" tone="danger" role="alert">
              <Icon name="Warning2" size={16} />
              <InlineNoticeTitle>Supplier search is unavailable</InlineNoticeTitle>
              <InlineNoticeDescription>
                {discovery.error instanceof Error
                  ? discovery.error.message
                  : "The external listings could not be retrieved. Try again shortly."}
              </InlineNoticeDescription>
            </InlineNotice>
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
                  <LoadingSkeleton className="h-24 rounded-lg" />
                  <LoadingSkeleton className="h-24 rounded-lg" />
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
                      const shortlistedProviderId =
                        shortlistedExternalListings.get(listingKey) ??
                        shortlistedExternalProviderByReference.get(
                          supplier.sourceId,
                        );
                      const isShortlisted = Boolean(shortlistedProviderId);
                      const canRemove = shortlistedProviderId
                        ? removableProviderIds.includes(shortlistedProviderId)
                        : false;
                      const isSaving = savingExternalListings.has(listingKey);
                      const isRemoving = shortlistedProviderId
                        ? removingProviders.has(shortlistedProviderId)
                        : false;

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
                            {supplier.phone ? (
                              <a
                                className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                href={`tel:${supplier.phone}`}
                              >
                                <Icon name="Call" size={15} />
                                Call {supplier.phone}
                              </a>
                            ) : (
                              <p className="m-0 mt-2 text-xs text-foreground-muted">
                                No public phone listed
                              </p>
                            )}
                            <p className="m-0 mt-1 inline-flex items-center gap-1 text-xs text-foreground-muted">
                              <Icon name="Star" size={13} />{" "}
                              {ratingText(
                                supplier.rating,
                                supplier.reviewCount,
                              )}
                            </p>
                            <p className="m-0 mt-1 text-xs text-foreground-muted">
                              Public listing via{" "}
                              {supplier.sourceProvider === "GEOAPIFY"
                                ? "Geoapify"
                                : supplier.sourceProvider}
                              ; email not provided
                            </p>
                          </div>
                          <div className="w-full sm:w-auto sm:shrink-0">
                            {isShortlisted ? (
                              <ActionButton
                                type="button"
                                isDisabled={!canRemove || isRemoving}
                                isLoading={isRemoving}
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  shortlistedProviderId && canRemove
                                    ? removeProviderFromShortlist(
                                        shortlistedProviderId,
                                        supplier.name,
                                      )
                                    : undefined
                                }
                              >
                                {canRemove
                                  ? "Remove from shortlist"
                                  : "Already in request"}
                              </ActionButton>
                            ) : contactCaptureListingKey === listingKey ? (
                              <form
                                className="w-full space-y-3 rounded-lg border border-border bg-surface-subtle p-3 sm:w-72"
                                onSubmit={(event) =>
                                  saveAndShortlist(event, supplier)
                                }
                              >
                                <p className="m-0 text-sm font-medium text-foreground">
                                  {supplier.phone
                                    ? "Save supplier and contact"
                                    : "Save supplier lead"}
                                </p>
                                <p className="m-0 text-xs leading-relaxed text-foreground-muted">
                                  {supplier.phone
                                    ? "No email came from this listing. Add one if you have it, or keep the public phone."
                                    : "This listing has no public contact route. Add one if you know it, or save the lead and follow up later."}
                                </p>
                                <FormControl>
                                  <FormControlLabel
                                    htmlFor={`external-email-${encodeURIComponent(listingKey)}`}
                                  >
                                    Business email{" "}
                                    <span className="font-normal text-foreground-muted">
                                      (optional)
                                    </span>
                                  </FormControlLabel>
                                  <TextInput
                                    autoComplete="email"
                                    id={`external-email-${encodeURIComponent(listingKey)}`}
                                    onChange={(event) =>
                                      setExternalContactEmail(
                                        event.target.value,
                                      )
                                    }
                                    placeholder="name@company.com"
                                    type="email"
                                    value={externalContactEmail}
                                  />
                                </FormControl>
                                <FormControl>
                                  <FormControlLabel
                                    htmlFor={`external-phone-${encodeURIComponent(listingKey)}`}
                                  >
                                    Business phone{" "}
                                    <span className="font-normal text-foreground-muted">
                                      (optional)
                                    </span>
                                  </FormControlLabel>
                                  <TextInput
                                    autoComplete="tel"
                                    id={`external-phone-${encodeURIComponent(listingKey)}`}
                                    onChange={(event) =>
                                      setExternalContactPhone(
                                        event.target.value,
                                      )
                                    }
                                    placeholder="+234 800 000 0000"
                                    type="tel"
                                    value={externalContactPhone}
                                  />
                                </FormControl>
                                <div className="flex flex-wrap justify-end gap-2">
                                  <ActionButton
                                    isDisabled={isSaving}
                                    size="sm"
                                    type="button"
                                    variant="ghost"
                                    onClick={() => {
                                      contactCaptureListingKeyRef.current =
                                        null;
                                      setContactCaptureListingKey(null);
                                      setExternalContactEmail("");
                                      setExternalContactPhone("");
                                    }}
                                  >
                                    Cancel
                                  </ActionButton>
                                  <ActionButton
                                    isLoading={isSaving}
                                    isDisabled={isSaving}
                                    size="sm"
                                    type="submit"
                                    variant="outline"
                                  >
                                    Save and shortlist
                                  </ActionButton>
                                </div>
                              </form>
                            ) : (
                              <ActionButton
                                type="button"
                                isDisabled={isSaving}
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  contactCaptureListingKeyRef.current =
                                    listingKey;
                                  setExternalContactEmail("");
                                  setExternalContactPhone(supplier.phone ?? "");
                                  setContactCaptureListingKey(listingKey);
                                }}
                              >
                                Save and shortlist
                              </ActionButton>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          ) : null}
        </WorkspaceTabPanel>

        <WorkspaceTabPanel
          className="mt-5 flex min-h-0 flex-1 flex-col"
          value="directory"
        >
          <div className="mb-3">
            <p className="m-0 text-xs font-medium text-foreground-muted">
              Suppliers for this service
            </p>
            <p className="m-0 mt-1 text-sm text-foreground">
              {serviceName} ·{" "}
              {serviceCategory
                ? providerCategoryLabels[serviceCategory.providerCategory]
                : "Other"}
            </p>
          </div>
          <SearchInput
            aria-label="Search vendor directory"
            className="shrink-0"
            delay={250}
            onSearch={setSearch}
            placeholder="Search supplier names in this category"
          />
          {providersQuery.isLoading ? (
            <div className="mt-4 space-y-2">
              <LoadingSkeleton className="h-16 rounded-lg" />
              <LoadingSkeleton className="h-16 rounded-lg" />
            </div>
          ) : providers.length === 0 ? (
            <EmptyState
              className="mt-4 flex-1 border border-border"
              description={
                search.trim()
                  ? `No ${serviceCategory ? providerCategoryLabels[serviceCategory.providerCategory].toLowerCase() : "other"} supplier matches this name. Try another search.`
                  : `Your team's saved ${serviceCategory ? providerCategoryLabels[serviceCategory.providerCategory].toLowerCase() : "other"} suppliers will appear here. Add suppliers under Vendors or save one from external search.`
              }
              icon={<Icon name="People" size={20} />}
              title={
                search.trim()
                  ? "No matching suppliers"
                  : "No suppliers saved yet"
              }
            />
          ) : (
            <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
              <div className="divide-y divide-border rounded-lg border border-border">
                {providers.map((provider) => {
                  const shortlisted = shortlistedProviderIds.includes(
                    provider.id,
                  );
                  const canRemove = removableProviderIds.includes(provider.id);
                  const isRemoving = removingProviders.has(provider.id);
                  return (
                    <div className="space-y-3 px-4 py-3" key={provider.id}>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="m-0 text-sm font-medium text-foreground">
                            {provider.name}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <StatusPill variant="secondary">
                              {provider.category}
                            </StatusPill>
                            <span className="text-xs text-foreground-muted">
                              {provider.location}
                            </span>
                            {!provider.contactEmail &&
                            !provider.contactPhone ? (
                              <StatusPill variant="warning">Contact needed</StatusPill>
                            ) : null}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground-muted">
                            {provider.contactEmail ? (
                              <a
                                className="underline underline-offset-2"
                                href={`mailto:${provider.contactEmail}`}
                              >
                                Email {provider.contactEmail}
                              </a>
                            ) : null}
                            {provider.contactPhone ? (
                              <a
                                className="underline underline-offset-2"
                                href={`tel:${provider.contactPhone}`}
                              >
                                Call {provider.contactPhone}
                              </a>
                            ) : null}
                            {!provider.contactEmail &&
                            !provider.contactPhone ? (
                              <span>No contact route saved</span>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2">
                          {!provider.contactEmail || !provider.contactPhone ? (
                            <ActionButton
                              type="button"
                              isDisabled={updateProviderContact.isPending}
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                beginContactEdit(
                                  provider.id,
                                  provider.contactEmail,
                                  provider.contactPhone,
                                )
                              }
                            >
                              Add contact detail
                            </ActionButton>
                          ) : null}
                          <ActionButton
                            type="button"
                            icon={
                              shortlisted ? (
                                <Icon name="TickCircle" size={15} />
                              ) : undefined
                            }
                            isDisabled={
                              shortlistingProviders.has(provider.id) ||
                              isRemoving ||
                              (shortlisted && !canRemove)
                            }
                            isLoading={
                              shortlistingProviders.has(provider.id) ||
                              isRemoving
                            }
                            isLeftIconVisible={shortlisted}
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              shortlisted
                                ? removeProviderFromShortlist(
                                    provider.id,
                                    provider.name,
                                  )
                                : shortlistProvider(provider.id, provider.name)
                            }
                          >
                            {shortlisted
                              ? canRemove
                                ? "Remove from shortlist"
                                : "Already in request"
                              : "Add to shortlist"}
                          </ActionButton>
                        </div>
                      </div>
                      {editingContactProviderId === provider.id ? (
                        <form
                          className="grid gap-3 rounded-lg border border-border bg-surface-subtle p-3 sm:grid-cols-2"
                          onSubmit={(event) =>
                            saveProviderContact(
                              event,
                              provider.id,
                              provider.name,
                            )
                          }
                        >
                          <FormControl>
                            <FormControlLabel
                              htmlFor={`supplier-email-${provider.id}`}
                            >
                              Business email
                            </FormControlLabel>
                            <TextInput
                              autoComplete="email"
                              id={`supplier-email-${provider.id}`}
                              onChange={(event) =>
                                setContactEmailDraft(event.target.value)
                              }
                              placeholder="name@company.com"
                              type="email"
                              value={contactEmailDraft}
                            />
                          </FormControl>
                          <FormControl>
                            <FormControlLabel
                              htmlFor={`supplier-phone-${provider.id}`}
                            >
                              Business phone
                            </FormControlLabel>
                            <TextInput
                              autoComplete="tel"
                              id={`supplier-phone-${provider.id}`}
                              onChange={(event) =>
                                setContactPhoneDraft(event.target.value)
                              }
                              placeholder="+234 800 000 0000"
                              type="tel"
                              value={contactPhoneDraft}
                            />
                          </FormControl>
                          <p className="m-0 text-xs leading-relaxed text-foreground-muted sm:col-span-2">
                            Use a public business contact or one confirmed by
                            your team. This does not verify the supplier&apos;s
                            identity.
                          </p>
                          <div className="flex justify-end gap-2 sm:col-span-2">
                            <ActionButton
                              isDisabled={updateProviderContact.isPending}
                              size="sm"
                              type="button"
                              variant="ghost"
                              onClick={() => setEditingContactProviderId(null)}
                            >
                              Cancel
                            </ActionButton>
                            <ActionButton
                              isLoading={updateProviderContact.isPending}
                              size="sm"
                              type="submit"
                              variant="outline"
                            >
                              Save contact details
                            </ActionButton>
                          </div>
                        </form>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </WorkspaceTabPanel>
      </WorkspaceTabs>
    </AppDialog>
  );
}
