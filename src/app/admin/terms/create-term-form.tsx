"use client";

import { useActionState, useRef, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createTermAction, type TermActionState } from "./actions";

const initial: TermActionState = {};

interface CreateTermFormProps {
  schools: Array<{ id: string; name: string }>;
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Saving…" : "Add term"}
    </Button>
  );
}

export function CreateTermForm({ schools }: CreateTermFormProps) {
  const [state, formAction] = useActionState(createTermAction, initial);
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    if (!state.error && formRef.current && state !== initial) {
      formRef.current.reset();
    }
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="school_id">School</Label>
        <select
          id="school_id"
          name="school_id"
          required
          defaultValue={schools[0]?.id ?? ""}
          className="w-full rounded-xl border border-input/85 bg-background/80 px-3 py-2 text-sm"
        >
          {schools.map((school) => (
            <option key={school.id} value={school.id}>
              {school.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" required placeholder="Fall 2026" />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="kind">Kind (optional)</Label>
        <Input id="kind" name="kind" placeholder="quarter, semester, summer-session" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="start_date">Start</Label>
          <Input id="start_date" name="start_date" type="date" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="end_date">End</Label>
          <Input id="end_date" name="end_date" type="date" required />
        </div>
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
