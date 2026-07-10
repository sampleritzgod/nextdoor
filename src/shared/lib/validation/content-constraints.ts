export const CONTENT_LIMITS = {
  title: { min: 3, max: 200 },
  alertBody: { min: 10, max: 5000 },
  jobDescription: { min: 20, max: 10000 },
  marketplaceDescription: { min: 10, max: 5000 },
  postBody: { min: 1, max: 10000 },
} as const;

export function validateTextLength(
  value: string,
  limits: { min: number; max: number },
  fieldLabel: string,
): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return `${fieldLabel} is required`;
  if (trimmed.length < limits.min) {
    return `${fieldLabel} must be at least ${limits.min} characters`;
  }
  if (trimmed.length > limits.max) {
    return `${fieldLabel} must be ${limits.max.toLocaleString()} characters or fewer`;
  }
  return undefined;
}

export function humanizeDbConstraintError(message: string): string {
  if (message.includes("jobs_description_check")) {
    return "Description must be at least 20 characters.";
  }
  if (message.includes("jobs_title_check")) {
    return "Title must be between 3 and 200 characters.";
  }
  if (message.includes("marketplace_items_description_check")) {
    return "Description must be at least 10 characters.";
  }
  if (message.includes("alerts_body_check") || message.includes("body_check")) {
    return "Details must be at least 10 characters.";
  }
  if (message.includes("alerts_title_check") || message.includes("title_check")) {
    return "Title must be between 3 and 200 characters.";
  }
  if (message.includes("violates row-level security")) {
    return "You do not have permission to perform this action. Ensure you are a member of this community.";
  }
  return message;
}
