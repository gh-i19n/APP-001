"use client";

import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { SupplierAccountShell, useSupplierProfile } from "../../../src/components/supplier-account-shell";
import { supplierApi, type SupplierProfile } from "../../../src/lib/supplier-client";
import { supplierCategories } from "../../../src/lib/supplier-categories";

export default function SupplierProfilePage() {
  const profile = useSupplierProfile();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError(null); setSaved(false);
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await supplierApi<SupplierProfile>("me", { method: "PUT", body: JSON.stringify(values) });
      await queryClient.invalidateQueries({ queryKey: ["supplier-profile"] });
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your business details.");
    } finally { setPending(false); }
  }

  return <SupplierAccountShell title="Business profile">
    <div className="mb-8 max-w-2xl">
      <p className="mb-2 flex items-center gap-2 text-sm text-foreground-muted"><Icon name="Briefcase" size={17} />Supplier directory</p>
      <h1 className="m-0 text-2xl font-semibold tracking-tight">Business profile</h1>
      <p className="mb-0 mt-2 text-sm text-foreground-muted">These are the business details planners see when they search Eventorch suppliers. Keep your contact routes current.</p>
    </div>
    {profile.data ? <form className="max-w-2xl space-y-5" onSubmit={submit}>
      <div className="space-y-1.5"><Label htmlFor="businessName">Business name</Label><Input id="businessName" name="businessName" defaultValue={profile.data.businessName} required maxLength={255} /></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="category">Main service</Label>
          <Select defaultValue={profile.data.category} name="category" required>
            <SelectTrigger className="w-full" id="category" variant="surface"><SelectValue /></SelectTrigger>
            <SelectContent>
              {supplierCategories.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5"><Label htmlFor="location">Business location</Label><Input id="location" name="location" defaultValue={profile.data.location} required maxLength={200} /></div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="contactEmail">Public business email</Label><Input id="contactEmail" name="contactEmail" type="email" defaultValue={profile.data.contactEmail} required /></div>
        <div className="space-y-1.5"><Label htmlFor="contactPhone">Public business phone</Label><Input id="contactPhone" name="contactPhone" type="tel" defaultValue={profile.data.contactPhone} required /></div>
      </div>
      <div className="space-y-1.5"><Label htmlFor="website">Website (optional)</Label><Input id="website" name="website" type="url" defaultValue={profile.data.website ?? ""} /></div>
      <div className="space-y-1.5"><Label htmlFor="description">Services and coverage (optional)</Label><Textarea id="description" name="description" rows={4} defaultValue={profile.data.description ?? ""} /></div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {saved ? <p role="status" className="text-sm text-success">Business details saved.</p> : null}
      <Button disabled={pending} type="submit"><Icon name="TickCircle" size={16} />{pending ? "Saving…" : "Save business profile"}</Button>
    </form> : null}
  </SupplierAccountShell>;
}
