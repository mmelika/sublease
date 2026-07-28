import Image from "next/image";
import { getProfileInitials } from "@/lib/profile";
import { cn } from "@/lib/utils";

interface ProfileAvatarProps {
  name: string;
  url?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = {
  sm: "h-10 w-10 text-sm",
  md: "h-16 w-16 text-xl",
  lg: "h-24 w-24 text-2xl",
};

const imageSizes = {
  sm: "40px",
  md: "64px",
  lg: "96px",
};

export function ProfileAvatar({
  name,
  url,
  size = "md",
  className,
}: ProfileAvatarProps) {
  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-medium text-muted-foreground ring-1 ring-border",
        sizeClasses[size],
        className,
      )}
    >
      {url ? (
        <Image
          src={url}
          alt={name}
          fill
          sizes={imageSizes[size]}
          className="object-cover"
          unoptimized
        />
      ) : (
        <span>{getProfileInitials(name)}</span>
      )}
    </div>
  );
}
