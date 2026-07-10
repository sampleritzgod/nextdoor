import { PublicNavbar } from "@/shared/components/organisms/app-navbar";
import { PublicFooter } from "@/shared/components/layout/public-footer";

export default function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-full w-full flex-col bg-background">
      <PublicNavbar />
      <main className="w-full flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
