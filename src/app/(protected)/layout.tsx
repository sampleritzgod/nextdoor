import { getAuthenticatedBootstrap } from "@/features/auth/application/server/get-session";
import { AuthRedirectGuard } from "@/features/auth/presentation/components/auth-redirect-guard";
import { OnboardingGate } from "@/features/auth/presentation/components/onboarding-gate";
import { SessionBootstrap } from "@/features/auth/presentation/components/session-bootstrap";
import { ProtectedAppShell } from "@/shared/components/layout/protected-app-shell";

export default async function ProtectedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const bootstrap = await getAuthenticatedBootstrap();

  return (
    <SessionBootstrap bootstrap={bootstrap}>
      <AuthRedirectGuard>
        <ProtectedAppShell>
          <OnboardingGate>{children}</OnboardingGate>
        </ProtectedAppShell>
      </AuthRedirectGuard>
    </SessionBootstrap>
  );
}
