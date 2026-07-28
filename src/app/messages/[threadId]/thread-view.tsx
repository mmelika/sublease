"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { CONTACT_NOTICE } from "@/lib/messages/sanitize";
import { sendMessageAction, type MessageActionState } from "../actions";

interface ThreadMessage {
  id: string;
  thread_id: string;
  sender_id: string;
  body: string;
  body_flagged: boolean;
  flag_reasons: unknown;
  created_at: string;
}

interface ThreadViewProps {
  threadId: string;
  currentUserId: string;
  initialMessages: ThreadMessage[];
  initialFlaggedNotice: boolean;
}

const initialState: MessageActionState = {};

const TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

const DAY_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "";
  const now = new Date();
  const sameDay =
    now.getFullYear() === date.getFullYear() &&
    now.getMonth() === date.getMonth() &&
    now.getDate() === date.getDate();
  if (sameDay) return TIME_FORMATTER.format(date);
  return `${DAY_FORMATTER.format(date)} · ${TIME_FORMATTER.format(date)}`;
}

function SendButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Sending…" : "Send"}
    </Button>
  );
}

export function ThreadView({
  threadId,
  currentUserId,
  initialMessages,
  initialFlaggedNotice,
}: ThreadViewProps) {
  const [messages, setMessages] = useState<ThreadMessage[]>(initialMessages);
  const [state, formAction] = useActionState(sendMessageAction, initialState);
  const [flaggedNotice, setFlaggedNotice] = useState(initialFlaggedNotice);
  const formRef = useRef<HTMLFormElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const browserClient = useMemo(() => {
    if (typeof window === "undefined") return null;
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return null;
    }
    return createSupabaseBrowserClient();
  }, []);

  useEffect(() => {
    if (!browserClient) return;
    const channel = browserClient
      .channel(`thread:${threadId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `thread_id=eq.${threadId}`,
        },
        (payload) => {
          const incoming = payload.new as ThreadMessage;
          setMessages((current) => {
            if (current.some((m) => m.id === incoming.id)) return current;
            return [...current, incoming];
          });
        },
      )
      .subscribe();

    return () => {
      browserClient.removeChannel(channel);
    };
  }, [browserClient, threadId]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (state.flagged) {
      setFlaggedNotice(true);
      formRef.current?.reset();
    } else if (state.error === undefined && state.flagged === false) {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <>
      {flaggedNotice && (
        <div className="rounded-2xl border border-amber-300/60 bg-amber-50/90 px-4 py-3 text-sm text-amber-900">
          <strong className="font-semibold">Heads up:</strong> we filtered contact
          info out of that message. Keep conversations on-platform so everyone stays
          safe. You&apos;ll see {" "}
          <code className="rounded bg-amber-100 px-1">{CONTACT_NOTICE}</code> in place
          of anything we stripped.
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col gap-4 pt-5">
          <div
            ref={scrollerRef}
            className="flex max-h-[520px] min-h-[320px] flex-col gap-3 overflow-y-auto rounded-2xl border border-border/70 bg-background/60 p-4"
          >
            {messages.length === 0 ? (
              <div className="m-auto text-sm text-muted-foreground">
                No messages yet. Say hi.
              </div>
            ) : (
              messages.map((message) => {
                const mine = message.sender_id === currentUserId;
                return (
                  <div
                    key={message.id}
                    className={cn(
                      "flex flex-col gap-1",
                      mine ? "items-end" : "items-start",
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-sm leading-6",
                        mine
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-foreground",
                      )}
                    >
                      {message.body}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                      <span>{formatTimestamp(message.created_at)}</span>
                      {message.body_flagged && (
                        <span className="text-amber-700">· filtered</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form ref={formRef} action={formAction} className="space-y-2">
            <input type="hidden" name="threadId" value={threadId} />
            <Textarea
              name="body"
              required
              rows={3}
              maxLength={4000}
              placeholder="Type a message. Phone numbers, emails, and links get scrubbed automatically."
            />
            {state.error && (
              <p className="text-sm text-destructive" role="alert">
                {state.error}
              </p>
            )}
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Keep it on-platform — share addresses or contact info only after you
                both agree to move forward.
              </span>
              <SendButton />
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
