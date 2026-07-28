// Scrub contact info from messages before they land in the database.
// Plan §5 requires phone + email + link-shortener handling with obfuscations
// like "five five five". We match generously and replace with a stock notice.

export const CONTACT_NOTICE =
  "[contact info removed — please keep conversations on-platform]";

export type FlagReason =
  | "phone"
  | "phone_words"
  | "email"
  | "url"
  | "shortener"
  | "handle";

export interface SanitizedMessage {
  body: string;
  flagged: boolean;
  reasons: FlagReason[];
}

const PHONE_DIGITS_RE = /(?:\+?\d[\s().-]*){10,}/g;

// Spelled-out numbers, allowing punctuation/spaces between words. Matches at
// least 7 digit-words in a row (captures "five five five one two three four").
const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "oh", // common substitute for zero
];

const PHONE_WORDS_RE = new RegExp(
  `(?:\\b(?:${NUMBER_WORDS.join("|")})\\b[\\s,.-]*){7,}`,
  "gi",
);

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

const SHORTENER_HOSTS = [
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "is.gd",
  "buff.ly",
  "rebrand.ly",
  "cutt.ly",
  "rb.gy",
  "s.id",
  "linktr.ee",
  "tiny.cc",
  "shorturl.at",
];

const SHORTENER_RE = new RegExp(
  `(?:https?:\\/\\/)?(?:www\\.)?(?:${SHORTENER_HOSTS.map((h) =>
    h.replace(/\./g, "\\."),
  ).join("|")})\\/\\S*`,
  "gi",
);

// Any other URL. Handles bare domains with common TLDs too (e.g. "reach me at
// myplace.com").
const URL_RE =
  /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\.(?:com|net|org|io|co|app|edu|gov|me)\b\S*/gi;

// Social handles — @something not preceded by an alphanumeric or @ (to avoid
// matching emails).
const HANDLE_RE = /(?<![\w@])@[A-Za-z0-9._]{3,}/g;

function apply(
  body: string,
  regex: RegExp,
  reason: FlagReason,
  reasons: Set<FlagReason>,
): string {
  return body.replace(regex, (match) => {
    reasons.add(reason);
    if (match.trim().length === 0) return match;
    return CONTACT_NOTICE;
  });
}

export function sanitizeMessageBody(input: string): SanitizedMessage {
  const reasons = new Set<FlagReason>();
  let body = input;

  body = apply(body, EMAIL_RE, "email", reasons);
  body = apply(body, SHORTENER_RE, "shortener", reasons);
  body = apply(body, URL_RE, "url", reasons);
  body = apply(body, PHONE_DIGITS_RE, "phone", reasons);
  body = apply(body, PHONE_WORDS_RE, "phone_words", reasons);
  body = apply(body, HANDLE_RE, "handle", reasons);

  // Collapse adjacent notices from compound matches.
  const escaped = CONTACT_NOTICE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const dupe = new RegExp(`(?:${escaped})(?:\\s*(?:${escaped}))+`, "g");
  body = body.replace(dupe, CONTACT_NOTICE);

  return {
    body,
    flagged: reasons.size > 0,
    reasons: Array.from(reasons),
  };
}
