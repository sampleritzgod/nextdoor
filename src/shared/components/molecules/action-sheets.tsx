"use client";

import { useState, type FormEvent } from "react";

import { FormField } from "@/shared/components/molecules/form-field";
import { FormSheet } from "@/shared/components/molecules/form-sheet";
import { Input, Label, Textarea } from "@/shared/components/atoms";
import { CONTENT_LIMITS, validateTextLength } from "@/shared/lib/validation/content-constraints";
import { cn } from "@/shared/lib/utils";

type SheetBaseProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting?: boolean;
};

export function ReportLostFoundSheet({
  open,
  onOpenChange,
  isSubmitting,
  onSubmit,
}: SheetBaseProps & {
  onSubmit: (values: {
    title: string;
    body: string;
    status: "Found" | "Lost";
    location?: string;
  }) => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<"Found" | "Lost">("Found");
  const [location, setLocation] = useState("");
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({});

  function reset() {
    setTitle("");
    setBody("");
    setStatus("Found");
    setLocation("");
    setErrors({});
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: { title?: string; body?: string } = {};
    const titleError = validateTextLength(title, CONTENT_LIMITS.title, "Item title");
    const bodyError = validateTextLength(body, CONTENT_LIMITS.postBody, "Description");
    if (titleError) nextErrors.title = titleError;
    if (bodyError) nextErrors.body = bodyError;
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    onSubmit({
      title: title.trim(),
      body: body.trim(),
      status,
      location: location.trim() || undefined,
    });
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title="Report Item"
      description="Help neighbors recover lost items or share something you found."
      submitLabel="Report Item"
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
    >
      <FormField label="Item title" htmlFor="lf-title" required error={errors.title}>
        <Input
          id="lf-title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (errors.title) setErrors({});
          }}
          placeholder="e.g. Black wallet with keys"
        />
      </FormField>

      <FormField label="Description" htmlFor="lf-body" required error={errors.body}>
        <Textarea
          id="lf-body"
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Color, distinguishing marks, where it was seen..."
        />
      </FormField>

      <div className="space-y-2">
        <Label className="text-sm font-semibold">Status</Label>
        <div className="grid grid-cols-2 gap-2">
          {(["Found", "Lost"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatus(value)}
              className={cn(
                "rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors",
                status === value
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:bg-muted",
              )}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <FormField label="Location" htmlFor="lf-location">
        <Input
          id="lf-location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Near gate, Block B lobby..."
        />
      </FormField>
    </FormSheet>
  );
}

export function CreateListingSheet({
  open,
  onOpenChange,
  isSubmitting,
  defaultCategory,
  onSubmit,
}: SheetBaseProps & {
  defaultCategory?: string;
  onSubmit: (values: {
    title: string;
    description: string;
    pricePaise: number;
    category?: string;
    imageFile?: File | null;
  }) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<{ title?: string; price?: string; description?: string }>({});

  function reset() {
    setTitle("");
    setDescription("");
    setPrice("");
    setImageFile(null);
    setErrors({});
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    const nextErrors: { title?: string; price?: string; description?: string } = {};
    const titleError = validateTextLength(trimmedTitle, CONTENT_LIMITS.title, "Title");
    const descriptionError = validateTextLength(
      trimmedDescription,
      CONTENT_LIMITS.marketplaceDescription,
      "Description",
    );
    if (titleError) nextErrors.title = titleError;
    if (descriptionError) nextErrors.description = descriptionError;
    const priceValue = Number(price);
    if (!price.trim() || Number.isNaN(priceValue) || priceValue <= 0) {
      nextErrors.price = "Enter a valid price in INR";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    onSubmit({
      title: trimmedTitle,
      description: trimmedDescription,
      pricePaise: Math.round(priceValue * 100),
      category: defaultCategory === "All" ? undefined : defaultCategory,
      imageFile,
    });
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title="Post a Listing"
      description="Sell or give away items to verified neighbors."
      submitLabel="Post Listing"
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
    >
      <FormField label="Title" htmlFor="listing-title" required error={errors.title}>
        <Input id="listing-title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </FormField>
      <FormField
        label="Description"
        htmlFor="listing-description"
        required
        error={errors.description}
        description="Describe the item and condition (min. 10 characters)."
      >
        <Textarea
          id="listing-description"
          rows={4}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
          }}
        />
      </FormField>
      <FormField label="Price (INR)" htmlFor="listing-price" required error={errors.price}>
        <Input
          id="listing-price"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="3500"
        />
      </FormField>
      <FormField label="Photo" htmlFor="listing-image">
        <Input
          id="listing-image"
          type="file"
          accept="image/*"
          onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
        />
      </FormField>
    </FormSheet>
  );
}

export function CreateEventSheet({
  open,
  onOpenChange,
  isSubmitting,
  defaultCategory,
  defaultDate,
  onSubmit,
}: SheetBaseProps & {
  defaultCategory?: string;
  defaultDate?: string;
  onSubmit: (values: {
    title: string;
    description: string;
    location: string;
    startsAt: string;
    category?: string;
  }) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("Community Hall");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("18:00");
  const [errors, setErrors] = useState<{ title?: string; date?: string; time?: string }>({});

  function reset() {
    setTitle("");
    setDescription("");
    setLocation("Community Hall");
    setEventDate(defaultDate ?? new Date().toISOString().slice(0, 10));
    setEventTime("18:00");
    setErrors({});
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      setEventDate(defaultDate ?? new Date().toISOString().slice(0, 10));
    }
    if (!next) reset();
    onOpenChange(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const nextErrors: { title?: string; date?: string; time?: string } = {};
    const titleError = validateTextLength(trimmedTitle, CONTENT_LIMITS.title, "Event title");
    if (titleError) nextErrors.title = titleError;
    if (!eventDate.trim()) nextErrors.date = "Date is required";
    if (!eventTime.trim()) nextErrors.time = "Time is required";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const startsAt = new Date(`${eventDate}T${eventTime}:00`);
    if (Number.isNaN(startsAt.getTime())) {
      setErrors({ date: "Enter a valid date and time" });
      return;
    }
    if (startsAt.getTime() < Date.now() - 60_000) {
      setErrors({ date: "Event must be in the future" });
      return;
    }

    onSubmit({
      title: trimmedTitle,
      description: description.trim(),
      location: location.trim() || "Community Hall",
      startsAt: startsAt.toISOString(),
      category: defaultCategory === "All" ? "Community" : defaultCategory,
    });
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={handleOpenChange}
      title="Create Event"
      description="Organize a gathering for your community."
      submitLabel="Create Event"
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
    >
      <FormField label="Event title" htmlFor="event-title" required error={errors.title}>
        <Input id="event-title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </FormField>
      <FormField label="Description" htmlFor="event-description">
        <Textarea
          id="event-description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Date" htmlFor="event-date" required error={errors.date}>
          <Input
            id="event-date"
            type="date"
            value={eventDate}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(e) => {
              setEventDate(e.target.value);
              if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
            }}
          />
        </FormField>
        <FormField label="Time" htmlFor="event-time" required error={errors.time}>
          <Input
            id="event-time"
            type="time"
            value={eventTime}
            onChange={(e) => {
              setEventTime(e.target.value);
              if (errors.time) setErrors((prev) => ({ ...prev, time: undefined }));
            }}
          />
        </FormField>
      </div>
      <FormField label="Location" htmlFor="event-location">
        <Input id="event-location" value={location} onChange={(e) => setLocation(e.target.value)} />
      </FormField>
    </FormSheet>
  );
}

export function CreateJobSheet({
  open,
  onOpenChange,
  isSubmitting,
  onSubmit,
}: SheetBaseProps & {
  onSubmit: (values: {
    title: string;
    description: string;
    compensationText?: string;
  }) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [compensationText, setCompensationText] = useState("");
  const [errors, setErrors] = useState<{ title?: string; description?: string }>({});

  function reset() {
    setTitle("");
    setDescription("");
    setCompensationText("");
    setErrors({});
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    const nextErrors: { title?: string; description?: string } = {};

    const titleError = validateTextLength(trimmedTitle, CONTENT_LIMITS.title, "Job title");
    const descriptionError = validateTextLength(
      trimmedDescription,
      CONTENT_LIMITS.jobDescription,
      "Description",
    );
    if (titleError) nextErrors.title = titleError;
    if (descriptionError) nextErrors.description = descriptionError;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSubmit({
      title: trimmedTitle,
      description: trimmedDescription,
      compensationText: compensationText.trim() || undefined,
    });
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title="Post a Gig"
      description="Hire a trusted neighbor for local help."
      submitLabel="Post Gig"
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
    >
      <FormField label="Job title" htmlFor="job-title" required error={errors.title}>
        <Input id="job-title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </FormField>
      <FormField
        label="Description"
        htmlFor="job-description"
        required
        error={errors.description}
        description="Include what you need done, timing, and any details neighbors should know (min. 20 characters)."
      >
        <Textarea
          id="job-description"
          rows={4}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
          }}
        />
      </FormField>
      <FormField label="Compensation" htmlFor="job-compensation">
        <Input
          id="job-compensation"
          value={compensationText}
          onChange={(e) => setCompensationText(e.target.value)}
          placeholder="₹600 / hour"
        />
      </FormField>
    </FormSheet>
  );
}

export function ReportEmergencySheet({
  open,
  onOpenChange,
  isSubmitting,
  onSubmit,
}: SheetBaseProps & {
  onSubmit: (values: { title: string; body: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({});

  function reset() {
    setTitle("");
    setBody("");
    setErrors({});
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: { title?: string; body?: string } = {};
    const titleError = validateTextLength(title, CONTENT_LIMITS.title, "Title");
    const bodyError = validateTextLength(body, CONTENT_LIMITS.alertBody, "Details");
    if (titleError) nextErrors.title = titleError;
    if (bodyError) nextErrors.body = bodyError;
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    onSubmit({ title: title.trim(), body: body.trim() });
  }

  return (
    <FormSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      title="Report Emergency"
      description="Broadcast an urgent safety alert to all residents."
      submitLabel="Send Alert"
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
    >
      <FormField label="Title" htmlFor="alert-title" required error={errors.title}>
        <Input id="alert-title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </FormField>
      <FormField
        label="Details"
        htmlFor="alert-body"
        required
        error={errors.body}
        description="Describe the situation clearly (min. 10 characters)."
      >
        <Textarea
          id="alert-body"
          rows={5}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="What happened and what should neighbors know?"
        />
      </FormField>
    </FormSheet>
  );
}
