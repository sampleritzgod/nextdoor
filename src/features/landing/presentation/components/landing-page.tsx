"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Calendar,
  ChevronDown,
  HelpCircle,
  MessageCircle,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import Link from "next/link";

import { siteConfig } from "@/shared/config/site";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";

import { DashboardMockup } from "./dashboard-mockup";

const CONTAINER = "mx-auto w-full max-w-[1400px] px-8";
const SECTION = "bg-background py-[120px]";
const HEADING = "text-4xl font-bold tracking-tight text-foreground sm:text-5xl";
const SUBHEADING = "mt-4 text-lg leading-relaxed text-muted-foreground";

const trustedBy = [
  "Hiranandani Gardens",
  "Prestige Shantiniketan",
  "DLF Cyber City",
  "Brigade Gateway",
  "Lodha Palava",
  "Sobha City",
] as const;

const features = [
  {
    icon: Users,
    title: "Neighborhood Feed",
    description:
      "Share updates, recommendations, and local news with verified neighbors in your community.",
  },
  {
    icon: ShoppingBag,
    title: "Local Marketplace",
    description:
      "Buy, sell, and trade within your community — from electronics to home decor with absolute trust.",
  },
  {
    icon: AlertTriangle,
    title: "Real-time Safety Alerts",
    description:
      "Instant notifications for utility outages, security advisories, and emergencies.",
  },
  {
    icon: Calendar,
    title: "Community Events",
    description:
      "Organize and join local festivals, society meetings, sports meetups, and hobby circles.",
  },
  {
    icon: Briefcase,
    title: "Neighborhood Jobs",
    description:
      "Hire trusted helpers, find tuition teachers, or discover part-time gigs next door.",
  },
  {
    icon: MessageCircle,
    title: "Safe Private Chat",
    description:
      "Coordinate handovers and connect with neighbors privately without sharing phone numbers.",
  },
] as const;

const testimonials = [
  {
    quote:
      "HomeCircle completely replaced our chaotic society WhatsApp group. Address verification prevents spammers and keeps our community private.",
    author: "Ananya K.",
    role: "Management Committee, Hiranandani Gardens",
    location: "Powai, Mumbai",
    avatarInitials: "AK",
  },
  {
    quote:
      "I sold my sofa set on the marketplace in 2 hours to a neighbor in the building next door. No shipping, no scammers.",
    author: "Rajesh P.",
    role: "Resident Member",
    location: "Koramangala, Bengaluru",
    avatarInitials: "RP",
  },
  {
    quote:
      "The safety alerts are incredibly helpful. When our block had a major water line repair, we got notified instantly.",
    author: "Sunita Sharma",
    role: "Block Representative",
    location: "Vasant Kunj, New Delhi",
    avatarInitials: "SS",
  },
] as const;

const faqs = [
  {
    question: "How is HomeCircle different from WhatsApp or Facebook groups?",
    answer:
      "Unlike general messaging apps, HomeCircle requires mandatory address verification so only verified residents can access your community. It is structured into feed, marketplace, safety alerts, and events.",
  },
  {
    question: "How do you verify my address?",
    answer:
      "We verify residency through official society document uploads, geo-location checks, or physical invite PIN validation, overseen by community administrators.",
  },
  {
    question: "Can I manage multiple societies on HomeCircle?",
    answer:
      "HomeCircle is built around hyperlocal privacy. Every profile belongs to exactly one verified community. If you move, you can request a community transfer.",
  },
  {
    question: "Is my personal contact information safe?",
    answer:
      "HomeCircle does not share your phone number, email address, or exact flat details with other members. Neighbors can chat securely using our private messenger.",
  },
] as const;

function SectionHeader({
  eyebrow,
  title,
  description,
  align = "center",
}: {
  eyebrow?: string;
  title: string;
  description: string;
  align?: "center" | "left";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl"}>
      {eyebrow && (
        <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-primary">
          {eyebrow}
        </p>
      )}
      <h2 className={HEADING}>{title}</h2>
      <p className={SUBHEADING}>{description}</p>
    </div>
  );
}

function FAQItem({ question, answer }: { question: string; answer: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-border py-5 last:border-0">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between gap-4 text-left text-base font-semibold text-foreground transition-colors hover:text-primary"
      >
        <span className="flex items-center gap-3">
          <HelpCircle className="size-4 shrink-0 text-primary" />
          {question}
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${isOpen ? "rotate-180 text-primary" : ""}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <p className="pb-1 pl-7 pt-3 text-sm leading-relaxed text-muted-foreground">{answer}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function LandingHero() {
  return (
    <section className="bg-background pb-[120px] pt-16">
      <div className={CONTAINER}>
        <div className="grid items-center gap-16 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-1.5 text-sm font-semibold text-primary">
              <Sparkles className="size-4" />
              {siteConfig.tagline}
            </div>

            <h1 className="text-5xl font-bold leading-[1.08] tracking-tight text-foreground lg:text-[56px]">
              Your neighborhood,{" "}
              <span className="text-primary">connected.</span>
            </h1>

            <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
              HomeCircle brings verified neighbors together. Coordinate society guidelines,
              trade locally on the trusted marketplace, and share emergency alerts on a platform
              built for Indian communities.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <Link href="/register">
                <Button
                  size="lg"
                  className="h-12 rounded-lg bg-primary px-8 text-base font-semibold hover:bg-primary/90"
                >
                  Join Your Community
                  <ArrowRight className="ml-2 size-4" />
                </Button>
              </Link>
              <Link href="#features">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-lg border-border bg-background px-8 text-base font-semibold text-foreground/80 hover:bg-muted"
                >
                  See Features
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-8 pt-2 text-sm font-medium text-muted-foreground">
              <div className="flex items-center gap-2">
                <Shield className="size-4 text-primary" />
                <span>100% Verified Members</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="size-4 text-primary" />
                <span>10K+ Indian Residents Active</span>
              </div>
              <div className="flex items-center gap-2">
                <Star className="size-4 fill-amber-400 text-amber-400" />
                <span>RWA Trusted Platform</span>
              </div>
            </div>
          </div>

          <div className="flex justify-center lg:justify-end">
            <DashboardMockup />
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingTrustedBy() {
  return (
    <section className={`${SECTION} border-t border-border`}>
      <div className={CONTAINER}>
        <p className="mb-10 text-center text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Trusted by residential communities across India
        </p>
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-6">
          {trustedBy.map((name) => (
            <div
              key={name}
              className="flex h-14 items-center justify-center rounded-lg border border-border bg-background px-4 text-center text-sm font-semibold text-foreground/80"
            >
              {name}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingFeatures() {
  return (
    <section id="features" className={SECTION}>
      <div className={CONTAINER}>
        <SectionHeader
          eyebrow="Features"
          title="Everything your neighborhood needs"
          description="Replace dozens of noisy chat groups with one structured, verified portal designed for the daily rhythms of local Indian community life."
        />

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card
                key={feature.title}
                className="rounded-xl border-border bg-background shadow-none transition-shadow hover:shadow-md"
              >
                <CardHeader className="p-6">
                  <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10">
                    <Icon className="size-5 text-primary" />
                  </div>
                  <CardTitle className="mt-4 text-lg font-bold text-foreground">
                    {feature.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-6 pb-6 pt-0">
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function LandingDashboardPreview() {
  return (
    <section id="dashboard" className={`${SECTION} border-t border-border`}>
      <div className={CONTAINER}>
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <SectionHeader
            eyebrow="Dashboard"
            title="One dashboard for your entire community"
            description="Manage feed, marketplace, alerts, and events from a single professional interface — built for society admins and residents alike."
            align="left"
          />
          <div className="flex justify-center lg:justify-end">
            <DashboardMockup className="max-w-full" />
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingMarketplace() {
  return (
    <section id="marketplace" className={SECTION}>
      <div className={CONTAINER}>
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <div className="order-2 lg:order-1">
            <div className="rounded-xl border border-border bg-background p-6">
              <div className="space-y-4">
                {[
                  { title: "Teak Study Table", price: "₹3,500", seller: "Rohan M. · B-402" },
                  { title: "Kids Bicycle (24\")", price: "₹2,200", seller: "Meera K. · A-105" },
                  { title: "Samsung Monitor 27\"", price: "₹8,500", seller: "Arjun S. · C-301" },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-center justify-between rounded-lg border border-border p-4"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-lg">
                        🛒
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{item.title}</p>
                        <p className="text-xs text-muted-foreground">{item.seller}</p>
                      </div>
                    </div>
                    <p className="text-sm font-bold text-primary">{item.price}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <SectionHeader
              eyebrow="Marketplace"
              title="Buy and sell with neighbors you trust"
              description="List items, coordinate pickups, and complete transactions within your verified community — no strangers, no shipping hassles."
              align="left"
            />
            <Link href="/register" className="mt-8 inline-block">
              <Button className="h-11 rounded-lg bg-primary px-6 font-semibold hover:bg-primary/90">
                Explore Marketplace
                <ArrowRight className="ml-2 size-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingCommunityFeed() {
  return (
    <section id="community-feed" className={`${SECTION} border-t border-border`}>
      <div className={CONTAINER}>
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <SectionHeader
            eyebrow="Community Feed"
            title="Stay connected with verified neighbors"
            description="Share recommendations, ask for help, and keep up with local updates in a structured feed — not buried in chat noise."
            align="left"
          />
          <div className="rounded-xl border border-border bg-background p-6">
            <div className="space-y-4">
              {[
                {
                  author: "Priya S. · Villa 45",
                  time: "15m ago",
                  text: "Looking for a reliable electrician in Block B. Any verified neighbors who can help?",
                },
                {
                  author: "Amit R. · Tower 2",
                  time: "1h ago",
                  text: "Great turnout at yesterday's society meeting. Minutes have been posted in the documents section.",
                },
                {
                  author: "Kavita D. · Flat 12B",
                  time: "3h ago",
                  text: "Does anyone have extra moving boxes? Happy to pick up from your doorstep.",
                },
              ].map((post) => (
                <div key={post.author} className="rounded-lg border border-border p-4">
                  <div className="flex items-center gap-2">
                    <div className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                      {post.author.slice(0, 2)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{post.author}</p>
                      <p className="text-xs text-muted-foreground">{post.time}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-foreground/80">{post.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingEvents() {
  return (
    <section id="events" className={SECTION}>
      <div className={CONTAINER}>
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-background p-6">
            <div className="space-y-4">
              {[
                {
                  title: "Society Diwali Mela",
                  date: "Sat, 25 Oct · 5:00 PM",
                  location: "Clubhouse",
                  attending: 48,
                },
                {
                  title: "Yoga in the Park",
                  date: "Sun, 26 Oct · 6:30 AM",
                  location: "Central Garden",
                  attending: 22,
                },
                {
                  title: "RWA Annual Meeting",
                  date: "Fri, 31 Oct · 7:00 PM",
                  location: "Community Hall",
                  attending: 85,
                },
              ].map((event) => (
                <div
                  key={event.title}
                  className="flex items-center gap-4 rounded-lg border border-border p-4"
                >
                  <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-lg bg-primary/10">
                    <Calendar className="size-5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">{event.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {event.date} · {event.location}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    {event.attending} going
                  </span>
                </div>
              ))}
            </div>
          </div>
          <SectionHeader
            eyebrow="Events"
            title="Organize and discover local gatherings"
            description="From society meetings to festival celebrations — create events, track RSVPs, and build stronger neighborhood bonds."
            align="left"
          />
        </div>
      </div>
    </section>
  );
}

export function LandingTestimonials() {
  return (
    <section id="testimonials" className={`${SECTION} border-t border-border`}>
      <div className={CONTAINER}>
        <SectionHeader
          eyebrow="Testimonials"
          title="Stories from verified neighbors"
          description="See how HomeCircle is helping local apartments and residential colonies foster trust and safety."
        />

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {testimonials.map((item) => (
            <Card
              key={item.author}
              className="flex h-full flex-col justify-between rounded-xl border-border bg-background p-6 shadow-none"
            >
              <div className="space-y-4">
                <div className="flex gap-1">
                  {[...Array(5)].map((_, index) => (
                    <Star key={index} className="size-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-sm leading-relaxed text-foreground/80">&ldquo;{item.quote}&rdquo;</p>
              </div>
              <div className="mt-8 flex items-center gap-3 border-t border-border pt-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                  {item.avatarInitials}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-foreground">{item.author}</h4>
                  <p className="text-xs text-muted-foreground">{item.role}</p>
                  <p className="mt-0.5 text-xs font-semibold text-primary">{item.location}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingFAQ() {
  return (
    <section id="faq" className={SECTION}>
      <div className={CONTAINER}>
        <SectionHeader
          eyebrow="FAQ"
          title="Frequently asked questions"
          description="Have questions about verification, safety, or community access? We have got you covered."
        />

        <div className="mx-auto mt-16 max-w-3xl rounded-xl border border-border bg-background p-6 sm:p-8">
          {faqs.map((faq) => (
            <FAQItem key={faq.question} question={faq.question} answer={faq.answer} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingCTA() {
  return (
    <section id="communities" className={`${SECTION} border-t border-border`}>
      <div className={CONTAINER}>
        <div className="rounded-2xl border border-border bg-background px-8 py-16 text-center sm:px-16">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Ready to bring your community together?
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">
            Join verified neighborhoods building safer, happier, and highly collaborative hyperlocal
            networks across India.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link href="/register">
              <Button
                size="lg"
                className="h-12 rounded-lg bg-primary px-8 font-semibold hover:bg-primary/90"
              >
                Get Started Free
                <ArrowRight className="ml-2 size-4" />
              </Button>
            </Link>
            <Link href="/login">
              <Button
                size="lg"
                variant="outline"
                className="h-12 rounded-lg border-border bg-background px-8 font-semibold text-foreground/80 hover:bg-muted"
              >
                Sign In
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingPage() {
  return (
    <div className="w-full bg-background">
      <LandingHero />
      <LandingTrustedBy />
      <LandingFeatures />
      <LandingDashboardPreview />
      <LandingMarketplace />
      <LandingCommunityFeed />
      <LandingEvents />
      <LandingTestimonials />
      <LandingFAQ />
      <LandingCTA />
    </div>
  );
}
