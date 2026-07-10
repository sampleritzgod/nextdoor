import type { SearchResult } from "@/features/search/infrastructure/api/search-repository";

export function getSearchResultPath(result: SearchResult): string {
  switch (result.type) {
    case "Marketplace":
      return `/marketplace?highlight=${result.id}`;
    case "Event":
      return `/events?highlight=${result.id}`;
    case "Post":
      return `/feed?highlight=${result.id}`;
    case "Member":
      return `/profile/${result.id}`;
    default:
      return "/search";
  }
}
