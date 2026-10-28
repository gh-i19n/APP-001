"use client";

import { supplierCategories } from "@/features/supplier-profile/config/supplier-categories";
import {
  SupplierAccountShell,
  useSupplierProfile,
} from "@/features/supplier-workspace/components/supplier-account-shell";
import { supplierApi } from "@/infrastructure/http/supplier-client";
import { type SupplierProfile } from "@/shared/supplier/types";
import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

export default function SupplierProfilePage() {
  const profile = useSupplierProfile();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    try {
      await supplierApi<SupplierProfile>("me", {
        method: "PUT",
        body: JSON.stringify(values),
      });
      await queryClient.invalidateQueries({ queryKey: ["supplier-profile"] });
      setSaved(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save your business details.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <SupplierAccountShell title="Business profile">
      <div className="mb-8 max-w-2xl">
        <p className="mb-2 flex items-center gap-2 text-sm text-foreground-muted">
          <Icon name="Briefcase" size={17} />
          Supplier directory
        </p>
        <h1 className="m-0 text-2xl font-semibold tracking-tight">
          Business profile
        </h1>
        <p className="mb-0 mt-2 text-sm text-foreground-muted">
          These are the business details planners see when they search Eventorch
          suppliers. Keep your contact routes current.
        </p>
      </div>
      {profile.data ? (
        <form className="max-w-2xl space-y-5" onSubmit={submit}>
          <FormControl>
            <FormControlLabel htmlFor="businessName">
              Business name
            </FormControlLabel>
            <TextInput
              id="businessName"
              name="businessName"
              defaultValue={profile.data.businessName}
              required
              maxLength={255}
            />
          </FormControl>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormControl>
              <FormControlLabel htmlFor="category">
                Main service
              </FormControlLabel>
              <SelectControl
                defaultValue={profile.data.category}
                name="category"
                required
              >
                <SelectControlTrigger
                  className="w-full"
                  id="category"
                  variant="surface"
                >
                  <SelectControlValue />
                </SelectControlTrigger>
                <SelectControlContent>
                  {supplierCategories.map(([value, label]) => (
                    <SelectControlItem key={value} value={value}>
                      {label}
                    </SelectControlItem>
                  ))}
                </SelectControlContent>
              </SelectControl>
            </FormControl>
            <FormControl>
              <FormControlLabel htmlFor="location">
                Business location
              </FormControlLabel>
              <TextInput
                id="location"
                name="location"
                defaultValue={profile.data.location}
                required
                maxLength={200}
              />
            </FormControl>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormControl>
              <FormControlLabel htmlFor="contactEmail">
                Public business email
              </FormControlLabel>
              <TextInput
                id="contactEmail"
                name="contactEmail"
                type="email"
                defaultValue={profile.data.contactEmail}
                required
              />
            </FormControl>
            <FormControl>
              <FormControlLabel htmlFor="contactPhone">
                Public business phone
              </FormControlLabel>
              <TextInput
                id="contactPhone"
                name="contactPhone"
                type="tel"
                defaultValue={profile.data.contactPhone}
                required
              />
            </FormControl>
          </div>
          <FormControl>
            <FormControlLabel htmlFor="website">
              Website (optional)
            </FormControlLabel>
            <TextInput
              id="website"
              name="website"
              type="url"
              defaultValue={profile.data.website ?? ""}
            />
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="description">
              Services and coverage (optional)
            </FormControlLabel>
            <TextAreaInput
              id="description"
              name="description"
              rows={4}
              defaultValue={profile.data.description ?? ""}
            />
          </FormControl>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {saved ? (
            <p role="status" className="text-sm text-success">
              Business details saved.
            </p>
          ) : null}
          <Button disabled={pending} type="submit">
            <Icon name="TickCircle" size={16} />
            {pending ? "Saving…" : "Save business profile"}
          </Button>
        </form>
      ) : null}
    </SupplierAccountShell>
  );
}
