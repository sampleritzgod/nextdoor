"use client";

import type { VariantProps } from "class-variance-authority";

import { Tag } from "@/shared/components/atoms";
import type { tagVariants } from "@/shared/components/atoms/tag";
import { cn } from "@/shared/lib/utils";

export type TagItem = {
  id: string;
  label: string;
  variant?: VariantProps<typeof tagVariants>["variant"];
};

type TagListProps = {
  tags: TagItem[];
  variant?: VariantProps<typeof tagVariants>["variant"];
  onRemove?: (id: string) => void;
  className?: string;
  "aria-label"?: string;
};

export function TagList({
  tags,
  variant,
  onRemove,
  className,
  "aria-label": ariaLabel,
}: TagListProps) {
  if (tags.length === 0) return null;

  return (
    <ul
      className={cn("m-0 flex list-none flex-wrap gap-2 p-0", className)}
      aria-label={ariaLabel}
    >
      {tags.map((tag) => (
        <li key={tag.id}>
          <Tag
            variant={tag.variant ?? variant ?? "default"}
            onRemove={onRemove ? () => onRemove(tag.id) : undefined}
          >
            {tag.label}
          </Tag>
        </li>
      ))}
    </ul>
  );
}

export function toTagItems(
  labels: string[],
  variant?: VariantProps<typeof tagVariants>["variant"],
): TagItem[] {
  return labels.map((label) => ({ id: label, label, variant }));
}
