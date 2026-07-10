import Link from "next/link";

import { getAuthenticatedBootstrap, requireRole } from "@/features/auth/application/server/get-session";
import { AuthRedirectGuard } from "@/features/auth/presentation/components/auth-redirect-guard";
import { SessionBootstrap } from "@/features/auth/presentation/components/session-bootstrap";
import { ProtectedAppShell } from "@/shared/components/layout/protected-app-shell";
import { Badge } from "@/shared/components/ui/badge";

export const metadata = {
  title: "Admin",
};

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireRole("admin");

  const bootstrap = await getAuthenticatedBootstrap();

  return (
    <SessionBootstrap bootstrap={bootstrap}>
      <AuthRedirectGuard>
        <ProtectedAppShell>
          <div className="border-b border-border bg-card px-4 py-3 sm:px-8 -mx-4 sm:-mx-6 lg:-mx-8 -mt-6 sm:-mt-6 lg:-mt-8 mb-6 sm:mb-8">
            <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-base font-bold text-foreground sm:text-lg">Admin Console</span>
                <Badge variant="outline" className="rounded-md border-border text-primary">
                  Admin only
                </Badge>
              </div>
              <Link href="/feed" className="text-sm font-semibold text-primary hover:underline">
                Back to app
              </Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-[1400px] flex-1">{children}</div>
        </ProtectedAppShell>
      </AuthRedirectGuard>
    </SessionBootstrap>
  );
}
