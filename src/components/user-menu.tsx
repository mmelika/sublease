"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

interface UserMenuProps {
  email: string;
  profileHref: string;
  triggerLabel: string;
  isAdmin: boolean;
  logoutAction: () => Promise<void>;
}

export function UserMenu({
  email,
  profileHref,
  triggerLabel,
  isAdmin,
  logoutAction,
}: UserMenuProps) {
  return (
    <div className="flex items-center gap-1">
      <Link
        href={profileHref}
        className={buttonVariants({ variant: "ghost", size: "sm" })}
        title={email}
      >
        {triggerLabel}
      </Link>
      {isAdmin && (
        <Link
          href="/admin/terms"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          Admin
        </Link>
      )}
      <form action={logoutAction}>
        <Button type="submit" variant="outline" size="sm">
          Log out
        </Button>
      </form>
    </div>
  );
}
