"use client";

import { useState, type KeyboardEvent } from "react";

import { Input } from "@/shared/components/atoms";
import { FormField, TagList, toTagItems } from "@/shared/components/molecules";
import { cn } from "@/shared/lib/utils";

type TagInputProps = {
  label: string;
  value: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  className?: string;
};

export function TagInput({ label, value, onChange, placeholder, className }: TagInputProps) {
  const [input, setInput] = useState("");

  function addTag(tag: string) {
    const trimmed = tag.trim();
    if (!trimmed || value.includes(trimmed) || value.length >= 20) return;
    onChange([...value, trimmed]);
    setInput("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(input);
    }
    if (e.key === "Backspace" && !input && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <FormField label={label} className={className}>
      <div className="space-y-2 rounded-lg border border-border bg-card p-3">
        {value.length > 0 ? (
          <TagList
            tags={toTagItems(value, "default")}
            onRemove={(id) => onChange(value.filter((tag) => tag !== id))}
            aria-label={`${label} tags`}
          />
        ) : null}
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => input && addTag(input)}
          placeholder={placeholder ?? "Type and press Enter"}
          aria-label={`Add ${label.toLowerCase()}`}
          className="border-border bg-background"
        />
      </div>
    </FormField>
  );
}

type ProfileTagsSectionProps = {
  skills: string[];
  interests: string[];
  languages: string[];
  className?: string;
};

export function ProfileTagsSection({
  skills,
  interests,
  languages,
  className,
}: ProfileTagsSectionProps) {
  const sections = [
    { label: "Skills", items: skills },
    { label: "Interests", items: interests },
    { label: "Languages", items: languages },
  ].filter((section) => section.items.length > 0);

  if (sections.length === 0) return null;

  return (
    <div className={cn("grid gap-4 sm:grid-cols-3", className)}>
      {sections.map((section) => (
        <div key={section.label}>
          <p className="text-body-sm font-medium">{section.label}</p>
          <TagList
            className="mt-2 gap-1.5"
            tags={toTagItems(section.items)}
            variant="outline"
            aria-label={section.label}
          />
        </div>
      ))}
    </div>
  );
}
