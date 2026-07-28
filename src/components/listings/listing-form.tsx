"use client";

import Image from "next/image";
import { useActionState } from "react";
import Link from "next/link";
import type { ListingFormState } from "@/app/listings/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PARKING_OPTIONS } from "@/lib/listings";

interface AcademicTermOption {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
}

interface ExistingPhoto {
  id: string;
  url: string;
}

interface ListingFormProps {
  action: (state: ListingFormState, formData: FormData) => Promise<ListingFormState>;
  submitLabel: string;
  cancelHref: string;
  academicTerms: AcademicTermOption[];
  existingPhotos?: ExistingPhoto[];
  defaults: {
    title: string;
    streetAddress: string;
    crossStreet: string;
    neighborhood: string;
    rentMonthly: string;
    subleaseStart: string;
    subleaseEnd: string;
    leaseEndDate: string;
    bedrooms: string;
    bathrooms: string;
    parking: string;
    description: string;
    preferredTenantNotes: string;
    furnished: boolean;
    petsAllowed: boolean;
    coversFullLease: boolean;
    disclaimerAccepted: boolean;
    termIds: string[];
  };
}

const initialState: ListingFormState = {};

export function ListingForm({
  action,
  submitLabel,
  cancelHref,
  academicTerms,
  existingPhotos = [],
  defaults,
}: ListingFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} encType="multipart/form-data" className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Listing basics</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="title">Headline</Label>
            <Input
              id="title"
              name="title"
              defaultValue={defaults.title}
              placeholder="Sunny room in a 3-bed near Foothill"
              maxLength={120}
              required
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="street_address">Street address</Label>
            <Input
              id="street_address"
              name="street_address"
              defaultValue={defaults.streetAddress}
              placeholder="123 Hathway Ave"
              maxLength={180}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cross_street">Cross street</Label>
            <Input
              id="cross_street"
              name="cross_street"
              defaultValue={defaults.crossStreet}
              placeholder="Hathway + Slack"
              maxLength={120}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="neighborhood">Neighborhood</Label>
            <Input
              id="neighborhood"
              name="neighborhood"
              defaultValue={defaults.neighborhood}
              placeholder="Foothill"
              maxLength={120}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rent_monthly">Monthly rent</Label>
            <Input
              id="rent_monthly"
              name="rent_monthly"
              type="number"
              defaultValue={defaults.rentMonthly}
              min={200}
              step={1}
              required
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bedrooms">Bedrooms</Label>
              <Input
                id="bedrooms"
                name="bedrooms"
                type="number"
                defaultValue={defaults.bedrooms}
                min={0}
                step={1}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bathrooms">Bathrooms</Label>
              <Input
                id="bathrooms"
                name="bathrooms"
                type="number"
                defaultValue={defaults.bathrooms}
                min={0}
                max={20}
                step={0.5}
                required
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dates and fit</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="sublease_start">Sublease start</Label>
            <Input
              id="sublease_start"
              name="sublease_start"
              type="date"
              defaultValue={defaults.subleaseStart}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sublease_end">Sublease end</Label>
            <Input
              id="sublease_end"
              name="sublease_end"
              type="date"
              defaultValue={defaults.subleaseEnd}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lease_end_date">Lease end date</Label>
            <Input
              id="lease_end_date"
              name="lease_end_date"
              type="date"
              defaultValue={defaults.leaseEndDate}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="parking">Parking</Label>
            <select
              id="parking"
              name="parking"
              defaultValue={defaults.parking}
              className="h-8 w-full rounded-lg border border-input bg-background/80 px-2.5 text-sm outline-none ring-0 transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="">Select parking</option>
              {PARKING_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 md:col-span-2">
            <div className="text-sm font-medium">Academic terms</div>
            <div className="grid gap-2 md:grid-cols-2">
              {academicTerms.length ? (
                academicTerms.map((term) => (
                  <label
                    key={term.id}
                    className="flex items-start gap-3 rounded-xl border border-border/80 bg-background/70 p-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      name="term_ids"
                      value={term.id}
                      defaultChecked={defaults.termIds.includes(term.id)}
                      className="mt-1"
                    />
                    <span>
                      <span className="block font-medium text-foreground">{term.name}</span>
                      <span className="block text-muted-foreground">
                        {term.start_date} to {term.end_date}
                      </span>
                    </span>
                  </label>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No academic terms are configured yet.
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Description and house rules</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              defaultValue={defaults.description}
              rows={7}
              maxLength={2500}
              placeholder="What makes the place good? Mention roommates, vibe, utilities, walking distance, or anything a serious renter should know."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="preferred_tenant_notes">Preferred tenant notes</Label>
            <Textarea
              id="preferred_tenant_notes"
              name="preferred_tenant_notes"
              defaultValue={defaults.preferredTenantNotes}
              rows={4}
              maxLength={900}
              placeholder="Optional. Example: looking for someone quiet, non-smoking, or able to move in early."
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex items-center gap-2 rounded-xl border border-border/80 bg-background/70 px-3 py-3 text-sm">
              <input
                type="checkbox"
                name="furnished"
                defaultChecked={defaults.furnished}
              />
              Furnished
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-border/80 bg-background/70 px-3 py-3 text-sm">
              <input
                type="checkbox"
                name="pets_allowed"
                defaultChecked={defaults.petsAllowed}
              />
              Pets allowed
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-border/80 bg-background/70 px-3 py-3 text-sm">
              <input
                type="checkbox"
                name="covers_full_lease"
                defaultChecked={defaults.coversFullLease}
              />
              Covers full lease
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Photos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {existingPhotos.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {existingPhotos.map((photo) => (
                <label
                  key={photo.id}
                  className="overflow-hidden rounded-2xl border border-border/80 bg-background/70"
                >
                  <div className="relative h-40 w-full">
                    <Image
                      src={photo.url}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 16rem, (min-width: 640px) 45vw, 100vw"
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                  <span className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
                    <input type="checkbox" name="remove_photo_ids" value={photo.id} />
                    Remove this photo
                  </span>
                </label>
              ))}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="photos">Add photos</Label>
            <Input
              id="photos"
              name="photos"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
            />
            <p className="text-xs text-muted-foreground">
              Up to 6 photos total. JPG, PNG, GIF, or WebP up to 8 MB each.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Lease confirmation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-start gap-3 rounded-2xl border border-border/80 bg-background/70 p-4 text-sm leading-6">
            <input
              type="checkbox"
              name="disclaimer_ack"
              defaultChecked={defaults.disclaimerAccepted}
              className="mt-1"
            />
            <span>
              I confirm I have reviewed my lease and will obtain any required landlord
              approval before finalizing a sublease.
            </span>
          </label>

          {state.error && (
            <p className="text-sm text-destructive" role="alert">
              {state.error}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : submitLabel}
            </Button>
            <Link href={cancelHref} className="inline-flex items-center text-sm text-muted-foreground underline-offset-4 hover:underline">
              Cancel
            </Link>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
