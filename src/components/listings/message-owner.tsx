"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { startThreadAction, type MessageActionState } from "@/app/messages/actions";

const initialState: MessageActionState = {};

interface MessageOwnerProps {
  listingId: string;
  ownerName: string;
}

function SendButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Sending…" : "Send message"}
    </Button>
  );
}

export function MessageOwner({ listingId, ownerName }: MessageOwnerProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(startThreadAction, initialState);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        Message {ownerName.split(" ")[0] || "owner"}
      </Button>
    );
  }

  return (
    <form action={formAction} className="w-full space-y-2">
      <input type="hidden" name="listingId" value={listingId} />
      <Textarea
        name="body"
        required
        rows={3}
        maxLength={4000}
        placeholder={`Say hi to ${ownerName.split(" ")[0] || "them"}. Share a bit about you and when you'd want to move in.`}
        autoFocus
      />
      <p className="text-xs text-muted-foreground">
        Contact info (phones, emails, links, social handles) is stripped before
        your message is delivered.
      </p>
      {state.error && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <SendButton />
      </div>
    </form>
  );
}
