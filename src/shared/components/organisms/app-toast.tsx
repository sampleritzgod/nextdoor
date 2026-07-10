"use client";

import { toast as sonnerToast } from "sonner";

type ToastOptions = {
  description?: string;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
};

function showToast(
  type: "success" | "error" | "warning" | "info" | "default",
  title: string,
  options?: ToastOptions,
) {
  const toastFn = {
    success: sonnerToast.success,
    error: sonnerToast.error,
    warning: sonnerToast.warning,
    info: sonnerToast.info,
    default: sonnerToast,
  }[type];

  return toastFn(title, {
    description: options?.description,
    duration: options?.duration ?? 4000,
    action: options?.action
      ? { label: options.action.label, onClick: options.action.onClick }
      : undefined,
  });
}

export const toast = {
  success: (title: string, options?: ToastOptions) =>
    showToast("success", title, options),
  error: (title: string, options?: ToastOptions) =>
    showToast("error", title, options),
  warning: (title: string, options?: ToastOptions) =>
    showToast("warning", title, options),
  info: (title: string, options?: ToastOptions) => showToast("info", title, options),
  message: (title: string, options?: ToastOptions) =>
    showToast("default", title, options),
  promise: sonnerToast.promise,
  dismiss: sonnerToast.dismiss,
};

export { Toaster } from "@/shared/components/ui/sonner";
