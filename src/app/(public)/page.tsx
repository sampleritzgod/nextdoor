import type { Metadata } from "next";
import dynamic from "next/dynamic";

import { siteConfig } from "@/shared/config/site";

const LandingPage = dynamic(
  () => import("@/features/landing/presentation/components/landing-page").then((mod) => mod.LandingPage),
  {
    loading: () => <div className="min-h-svh animate-pulse bg-muted" aria-busy="true" aria-label="Loading" />,
  },
);

export const metadata: Metadata = {
  title: siteConfig.name,
  description: siteConfig.description,
};

export default function HomePage() {
  return <LandingPage />;
}
