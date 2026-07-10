import type { ComponentProps } from "react";

import { cva, type VariantProps } from "class-variance-authority";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";

const appCardVariants = cva("", {
  variants: {
    variant: {
      default: "",
      elevated: "",
      interactive: "cursor-pointer",
      ghost: "border-transparent bg-transparent shadow-none ring-0",
      outline: "bg-transparent shadow-none",
    },
    padding: {
      none: "[--card-spacing:0]",
      sm: "[--card-spacing:--spacing(3)]",
      default: "[--card-spacing:--spacing(4)]",
      lg: "[--card-spacing:--spacing(6)]",
    },
  },
  defaultVariants: {
    variant: "default",
    padding: "default",
  },
});

type AppCardProps = ComponentProps<typeof Card> &
  VariantProps<typeof appCardVariants>;

function AppCard({ className, variant, padding, ...props }: AppCardProps) {
  return (
    <Card
      className={cn(appCardVariants({ variant, padding }), className)}
      {...props}
    />
  );
}

export {
  AppCard,
  CardContent as AppCardContent,
  CardDescription as AppCardDescription,
  CardFooter as AppCardFooter,
  CardHeader as AppCardHeader,
  CardTitle as AppCardTitle,
  appCardVariants,
};
