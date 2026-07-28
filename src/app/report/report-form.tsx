"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitReportAction, type ReportActionState } from "./actions";

const REASONS = [
  "Scam or fraud",
  "Harassment",
  "Off-platform contact pressure",
  "Misleading or fake listing",
  "Prohibited content",
  "Other",
];

const initial: ReportActionState = {};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Sending…" : "Submit report"}
    </Button>
  );
}

interface ReportFormProps {
  targetType: "listing" | "user" | "message";
  targetId: string;
}

export function ReportForm({ targetType, targetId }: ReportFormProps) {
  const [state, formAction] = useActionState(submitReportAction, initial);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="target_type" value={targetType} />
      <input type="hidden" name="target_id" value={targetId} />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Reason</legend>
        <div className="space-y-2">
          {REASONS.map((reason) => (
            <label
              key={reason}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm"
            >
              <input
                type="radio"
                name="reason"
                value={reason}
                required
                className="accent-foreground"
              />
              {reason}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Details (optional)</Label>
        <Textarea
          id="notes"
          name="notes"
          rows={4}
          maxLength={2000}
          placeholder="What happened? Links, timestamps, anything that helps us investigate."
        />
      </div>

      {state.error && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}

      <SubmitButton />
    </form>
  );
}
