import type { Community } from "@/features/communities/domain";
import type { AuthBootstrapPayload } from "@/features/auth/application/lib/auth-session-cache";

export type ServerBootstrapPayload = AuthBootstrapPayload & {
  community: Community | null;
};
