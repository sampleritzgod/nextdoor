"use client";

import { Separator } from "@/shared/components/atoms";
import { Typography } from "@/shared/components/atoms/typography";

export function AuthDivider({ label = "or continue with" }: { label?: string }) {
  return (
    <div className="relative my-6">
      <Separator />
      <Typography
        variant="caption"
        muted
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background px-3"
      >
        {label}
      </Typography>
    </div>
  );
}
