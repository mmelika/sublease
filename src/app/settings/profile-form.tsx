"use client";

import { useActionState } from "react";
import { updateProfileAction, type ProfileActionState } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface ProfileFormProps {
  defaults: {
    fullName: string;
    displayName: string;
    gradYear: string;
    major: string;
    bio: string;
    hasAvatar: boolean;
  };
}

const initialState: ProfileActionState = {};

export function ProfileForm({ defaults }: ProfileFormProps) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initialState);

  return (
    <form action={formAction} encType="multipart/form-data" className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="full_name">Full name</Label>
          <Input
            id="full_name"
            name="full_name"
            defaultValue={defaults.fullName}
            maxLength={120}
            placeholder="Jane Doe"
          />
          <p className="text-xs text-muted-foreground">
            Stored privately for account identity and moderation.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="display_name">Public display name</Label>
          <Input
            id="display_name"
            name="display_name"
            defaultValue={defaults.displayName}
            maxLength={80}
            placeholder="Jane D."
          />
          <p className="text-xs text-muted-foreground">
            This is what other students will see on your public profile.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="grad_year">Grad year</Label>
          <Input
            id="grad_year"
            name="grad_year"
            type="number"
            defaultValue={defaults.gradYear}
            min={2024}
            max={2100}
            placeholder="2027"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="major">Major</Label>
          <Input
            id="major"
            name="major"
            defaultValue={defaults.major}
            maxLength={120}
            placeholder="Computer Science"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="bio">Bio</Label>
        <Textarea
          id="bio"
          name="bio"
          defaultValue={defaults.bio}
          maxLength={600}
          placeholder="Share the basics: neighborhood, habits, or what kind of sublease setup you’re looking for."
          rows={6}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="avatar">Avatar</Label>
        <Input
          id="avatar"
          name="avatar"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
        />
        <p className="text-xs text-muted-foreground">
          Optional. JPG, PNG, GIF, or WebP up to 2 MB.
        </p>
        {defaults.hasAvatar && (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" name="remove_avatar" value="on" />
            Remove current avatar
          </label>
        )}
      </div>

      {state.notice && (
        <p className="text-sm text-emerald-600" role="status">
          {state.notice}
        </p>
      )}
      {state.error && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
