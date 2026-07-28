export const metadata = { title: "Privacy Policy" };

const UPDATED = "April 24, 2026";

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="text-sm text-muted-foreground">Last updated: {UPDATED}</p>

      <p>
        This is a plain-language privacy policy for the MVP. It explains what we
        collect, how it&apos;s used, and what choices you have.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Your school email address (required for signup).</li>
        <li>Profile fields you set: display name, grad year, major, bio, avatar.</li>
        <li>Listings you create and messages you send.</li>
        <li>Basic technical logs (IP, user agent) for abuse prevention.</li>
      </ul>

      <h2>What we don&apos;t collect</h2>
      <ul>
        <li>No payment information — we don&apos;t process rent.</li>
        <li>No background checks, no credit reports, no ID photos.</li>
        <li>No third-party ad trackers.</li>
      </ul>

      <h2>How we use it</h2>
      <p>
        To operate the marketplace: show your listing and profile to other verified
        students, deliver messages, send transactional emails (verification,
        resets), and investigate abuse reports.
      </p>

      <h2>Who sees what</h2>
      <p>
        Your public profile shows first name + last initial, grad year, and major.
        Your full name and email are only shared inside an active thread with
        someone you&apos;ve chosen to message. Admins can see reports and message
        content when investigating abuse.
      </p>

      <h2>Sub-processors</h2>
      <ul>
        <li>Supabase (database, auth, storage)</li>
        <li>Vercel or Cloudflare Pages (hosting)</li>
        <li>OpenStreetMap / Nominatim (maps + geocoding)</li>
      </ul>

      <h2>Your choices</h2>
      <p>
        You can edit or delete your listings any time, edit your profile, and
        delete your account by emailing the operator. Account deletion removes
        your profile and listings; messages you sent stay in the recipient&apos;s
        thread history.
      </p>

      <h2>Security</h2>
      <p>
        We use Supabase row-level security and standard transport encryption. No
        system is perfect — don&apos;t share sensitive information (SSN, bank
        details) through this Service.
      </p>

      <h2>Contact</h2>
      <p>
        Questions: contact the operator via the email on your school&apos;s approval
        record.
      </p>
    </>
  );
}
