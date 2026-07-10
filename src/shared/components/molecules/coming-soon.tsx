"use client";

import type { ComponentProps } from "react";

import { Button } from "@/shared/components/atoms";

type PhoneLinkButtonProps = ComponentProps<typeof Button> & {
  phone?: string | null;
};

export function PhoneLinkButton({ phone, children, className, ...props }: PhoneLinkButtonProps) {
  if (phone?.trim()) {
    return (
      <Button
        nativeButton={false}
        render={<a href={`tel:${phone.trim()}`} />}
        className={className}
        {...props}
      >
        {children}
      </Button>
    );
  }

  return (
    <Button variant="outline" disabled className={className} {...props}>
      {children}
    </Button>
  );
}
