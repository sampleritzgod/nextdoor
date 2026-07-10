# HomeCircle — Community Management System

HomeCircle is a private hyperlocal community platform for India. Every user belongs to exactly one private community. All content is isolated using Supabase Row Level Security (RLS).

## Architecture

```
src/features/communities/
├── domain/           # Entities, roles, permissions
├── schemas/          # Zod validation
├── application/      # Hooks, Zustand store
├── infrastructure/   # Supabase repository
└── presentation/     # UI components
```

## Database Tables

| Table | Purpose |
|-------|---------|
| `communities` | Private community containers |
| `community_members` | Membership with roles |
| `community_invites` | Secure invite links & QR codes |
| `community_requests` | Join/switch approval workflow |
| `community_settings` | Per-community configuration |
| `community_announcements` | Admin announcements |

All content tables include `community_id` for RLS isolation.

## Roles & Permissions

| Role | Key permissions |
|------|-----------------|
| **Owner** | Full control, transfer ownership, delete community |
| **Admin** | Approve members, moderate content, manage events/marketplace |
| **Moderator** | Review reports, remove posts, warn members |
| **Member** | Create posts, buy/sell, join events, vote, chat |

## Routes

| Route | Description |
|-------|-------------|
| `/community` | Community dashboard |
| `/community/members` | Member management |
| `/community/invites` | Invite links & QR codes |
| `/communities/search` | Search & join communities |
| `/communities/create` | Create new community |
| `/communities/join/[code]` | Join via invite link |
| `/onboarding/pending` | Pending approval state |

## Key RPCs

- `create_community` — Create community (caller becomes owner)
- `request_join_community` — Submit join/switch request
- `approve_community_request` — Admin approves member
- `reject_community_request` — Admin rejects request
- `leave_community` — Leave current community
- `search_communities` — Public discovery search
- `get_community_dashboard_stats` — Dashboard analytics

## RLS Helpers

Security-definer functions avoid recursive RLS:

- `get_auth_community_id()`
- `is_approved_member(community_id)`
- `is_community_admin(community_id)`
- `get_community_role(community_id)`

## Running Migrations

```bash
supabase db reset   # Apply all migrations including 00018, 00019
```

## Environment

```env
NEXT_PUBLIC_APP_NAME=HomeCircle
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```
