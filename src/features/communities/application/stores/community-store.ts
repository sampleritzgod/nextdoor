import { create } from "zustand";
import { devtools } from "zustand/middleware";

import type { Community, CommunityRole } from "@/features/communities/domain";

type CommunityState = {
  currentCommunity: Community | null;
  userRole: CommunityRole;
  setCurrentCommunity: (community: Community | null) => void;
  setUserRole: (role: CommunityRole) => void;
};

export const useCommunityStore = create<CommunityState>()(
  devtools(
    (set) => ({
      currentCommunity: null,
      userRole: "guest",
      setCurrentCommunity: (community) => set({ currentCommunity: community }),
      setUserRole: (role) => set({ userRole: role }),
    }),
    { name: "CommunityStore" },
  ),
);
