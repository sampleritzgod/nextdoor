import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  Briefcase,
  Calendar,
  Home,
  MessageCircle,
  Search,
  Settings,
  ShoppingBag,
  Store,
  User,
  Users,
  Wrench,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  description?: string;
};

export const mainNavItems: NavItem[] = [
  { title: "Feed", href: "/feed", icon: Home, description: "Neighborhood updates" },
  {
    title: "Community",
    href: "/community",
    icon: Users,
    description: "Community dashboard",
  },
  {
    title: "Marketplace",
    href: "/marketplace",
    icon: ShoppingBag,
    description: "Buy & sell locally",
  },
  {
    title: "Lost & Found",
    href: "/lost-found",
    icon: Search,
    description: "Report lost items",
  },
  { title: "Events", href: "/events", icon: Calendar, description: "Local gatherings" },
  {
    title: "Alerts",
    href: "/alerts",
    icon: AlertTriangle,
    description: "Safety & emergencies",
  },
  { title: "Jobs", href: "/jobs", icon: Briefcase, description: "Local opportunities" },
  {
    title: "Services",
    href: "/services",
    icon: Wrench,
    description: "Neighborhood services",
  },
  {
    title: "Directory",
    href: "/directory",
    icon: Store,
    description: "Local businesses",
  },
  { title: "Chat", href: "/chat", icon: MessageCircle, description: "Message neighbors" },
];

export const userNavItems: NavItem[] = [
  { title: "Profile", href: "/profile", icon: User },
  { title: "Settings", href: "/profile/settings", icon: Settings },
];

export const publicNavItems = [
  { title: "Features", href: "#features" },
  { title: "Dashboard", href: "#dashboard" },
  { title: "Communities", href: "#communities" },
] as const;

export const authNavItems = [
  { title: "Sign in", href: "/login" },
  { title: "Get started", href: "/register" },
] as const;
