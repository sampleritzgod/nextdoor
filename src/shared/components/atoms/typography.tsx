import type { ComponentPropsWithoutRef, ElementType } from "react";

import type { TypographyVariant } from "@/shared/design-system/tokens";
import { cn } from "@/shared/lib/utils";

const variantClasses: Record<TypographyVariant, string> = {
  "display-2xl": "text-display-2xl",
  "display-xl": "text-display-xl",
  "display-lg": "text-display-lg",
  "heading-xl": "text-heading-xl",
  "heading-lg": "text-heading-lg",
  "heading-md": "text-heading-md",
  "heading-sm": "text-heading-sm",
  "body-lg": "text-body-lg",
  "body-md": "text-body-md",
  "body-sm": "text-body-sm",
  caption: "text-caption",
  overline: "text-overline",
};

const defaultElements: Partial<Record<TypographyVariant, ElementType>> = {
  "display-2xl": "h1",
  "display-xl": "h1",
  "display-lg": "h1",
  "heading-xl": "h2",
  "heading-lg": "h2",
  "heading-md": "h3",
  "heading-sm": "h4",
  "body-lg": "p",
  "body-md": "p",
  "body-sm": "p",
  caption: "span",
  overline: "span",
};

type TypographyProps<T extends ElementType> = {
  as?: T;
  variant?: TypographyVariant;
  muted?: boolean;
} & ComponentPropsWithoutRef<T>;

export function Typography<T extends ElementType = "p">({
  as,
  variant = "body-md",
  muted = false,
  className,
  children,
  ...props
}: TypographyProps<T>) {
  const Component = as ?? defaultElements[variant] ?? "p";

  return (
    <Component
      className={cn(
        variantClasses[variant],
        muted && "text-muted-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}
