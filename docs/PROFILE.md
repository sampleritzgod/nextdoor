# User Profile System

HomeCircle profile module with public/private views, privacy controls, media uploads, and tabbed settings.

## Routes

| Route | Description |
|-------|-------------|
| `/profile` | Your profile |
| `/profile/[userId]` | View another member (privacy-filtered) |
| `/profile/settings` | Tabbed profile settings |

## Settings Tabs

- **Personal Info** — name, bio, occupation, skills, social links, emergency contact
- **Privacy** — visibility (public / community / private) + per-field toggles
- **Notifications** — notification preferences (stored in `privacy_settings.notifications`)
- **Security** — verification request + session management
- **Community** — role and join date
- **Appearance** — layout preferences

## Database

Migration `00020_user_profile_system.sql` adds profile columns, `profile_badges`, storage bucket, and privacy-aware RPCs.

## Privacy

`get_profile_for_viewer` enforces profile visibility and per-field privacy toggles. Emergency contact is owner-only.
