# FitPartner Feature Inventory

Last updated: 2026-05-17

This is the living feature inventory for the app. It is meant to answer:

- what the product currently does
- what operational/admin tools already exist
- what infrastructure is already wired
- what is still intentionally not part of the product

When new features are added, this file should be updated in the same change whenever practical.

## 1. Product Summary

FitPartner is a peer-to-peer mobile app for finding workout partners nearby.

Core product loop:

1. Create an account
2. Complete profile and location
3. Browse nearby partner requests
4. Express interest or post your own request
5. Match with another person
6. Confirm meetup details
7. Chat and coordinate
8. Check in on the day of the session
9. Mark the outcome afterward
10. Leave a review and build trust

This is not currently a trainer marketplace or payment product.

## 2. Repo Structure

- `frontend/`
  - Expo React Native app
  - TypeScript
  - React Navigation
  - React Query
- `backend/`
  - Node.js
  - Express
  - TypeScript
  - Prisma
  - Supabase Postgres
  - Supabase Storage
- `shared/`
  - shared enums/types/constants used across frontend/backend

## 3. User-Facing Features

### 3.1 Authentication and Account Access

- Register account
- Login
- Session persistence with AsyncStorage
- Auto-logout on expired/invalid token
- Fetch current authenticated user
- Email verification
- Resend verification email
- Forgot password
- Reset password with pasted code flow
- Change password while logged in
- Delete account from profile

### 3.2 Onboarding and Account Completeness

- Account-level onboarding gating based on real profile completeness
- Friendly onboarding for:
  - fitness level
  - bio
  - profile photo
  - location
- Readiness/progress messaging in profile
- Cross-device consistency is based on saved user data, not only local flags

### 3.3 Profile

- View current profile
- Dedicated profile home focused on identity, trust, and discovery readiness
- Public profile preview so users can see how their profile appears to other people
- Open another person's profile from discovery, matches, chat, and conversation history
- Edit name
- Edit bio
- Edit fitness level
- Edit location
- Upload profile photo
- Remove profile photo
- Save up to 5 profile photos, with the first photo acting as the main avatar across the app
- Trust snapshot shown in profile
- Dedicated settings screen for:
  - verification
  - notifications / push testing
  - light / dark appearance toggle
  - password change
  - sign out
  - account deletion
- Language toggle in settings for English / German
- Dark mode now includes an app-wide ambient gradient/orb background treatment across the main signed-in product flow

### 3.3a Localization

- Persisted app language preference
- Persisted light / dark theme preference
- English / German language toggle
- Localized auth, onboarding, profile, settings, reviews, reporting, and core discovery/matches shell copy
- Locale-aware session date/time formatting

### 3.4 Human-Friendly Location Handling

- Use current device location
- Resolve typed city/country into coordinates
- Save resolved location to user profile
- Show readable place labels instead of raw coordinates

### 3.5 Discovery

- Browse nearby live partner requests
- Discovery respects saved profile preferences for activity types and max distance
- Discovery respects each post's own visibility radius, so a request can stay local unless the poster intentionally widens it
- `All` listings mode
- `Swipe` deck mode
- Search requests
- Filter by activity type
- Filter by flexible schedule
- Sort by:
  - closest
  - soonest
  - top rated
- Empty states with guidance
- Real trust/identity cues on discovery cards
- Full partner profile/detail screen before sending interest

### 3.6 Posting a Partner Request

- Create a session/request
- Choose flexible schedule or fixed time
- Set how far away people can still discover and express interest in that post
- Use native date/time pickers
- Edit your own post
- Cancel your own post
- View unmatched created posts

### 3.7 Interest and Matching Flow

- Sending interest to someone else's request
- Creator-side interested queue review
- Only the meetup creator can see interested people for that post
- Tinder-like swipe/review flow for the poster
- Select a partner from interested candidates
- Optional broader nearby pool separate from the main interested queue
- Match moves into session detail + coordination
- Creator-side flow prioritizes real interested people instead of first-come-first-served matching
- Direct self-join is disabled; matching must go through creator choice

### 3.8 Matches and Session Management

- Upcoming sessions feed
- Past sessions feed
- Partner info on match cards
- Last message preview
- Unread count badge
- Session status indicators
- Session detail screen
- Real “what happens next” guided match flow

### 3.9 Session Planning

- Confirm meetup time
- Confirm meeting point
- Add meetup notes
- Edit plan later
- Show confirmed plan in:
  - matches
  - session detail
  - chat
- Native date/time picker for plan editing

### 3.10 Chat and Coordination

- Dedicated `Chats` tab in the main navigation
- `Chats` now focuses on active conversations in a cleaner message-list format
- Past session history now lives under `Matches` as a separate `History / Verlauf` surface
- History groups old sessions under the same person instead of treating every meetup like a separate top-level thread
- Per-session chat
- Send messages
- Read state / mark messages read
- Tap names/avatars in chat surfaces to open the partner profile
- Pinned plan card in chat
- Quick coordination states after confirmation
- Day-of quick replies and coordination signals
- Past session conversations remain browseable as history

### 3.11 Day-of Check-ins

- `ON_MY_WAY`
- `RUNNING_LATE`
- `ARRIVED`
- Show my status and partner status in coordination surfaces

### 3.12 Session Outcomes

- Mark session as:
  - completed
  - canceled
  - no-show
- Outcome flow shown for past sessions
- Reviews only unlock after valid completed outcomes

### 3.13 Reviews and Trust

- Leave post-session review
- View pending review prompts
- Aggregate trust summary
- Show trust on:
  - discovery
  - partner profile
  - candidate deck
  - matches
  - profile
- Trust signals include:
  - average rating
  - review count
  - completed session count

### 3.14 Safety

- Block user
- Report user
- Safety actions available from key surfaces
- Blocked users are excluded from matching/discovery flows
- Blocked pairs cannot continue normal interaction flow
- Public activity views only expose still-open meetup requests for other users
- Matched/check-in/planning state is not exposed through public activity browsing

## 4. Admin / Internal Tools

### 4.1 Moderation Panel

- Internal web moderation panel
- Served from backend
- Report list
- Report detail
- Report status updates:
  - `OPEN`
  - `REVIEWED`
  - `CLOSED`
- Admin-key protected

### 4.2 Ops Snapshot

- Internal panel includes operational summary cards
- Tracks things like:
  - new users
  - partner requests
  - interests
  - matches
  - messages
  - reviews
  - onboarding completions
  - profile photo uploads
  - open reports
  - recent backend errors

## 5. Notifications

- Expo push token registration
- Push token refresh handling
- Push token unregister on logout
- Notification tap opens the right chat/session
- Push test action in profile
- Build/device readiness messaging for push testing

## 6. Telemetry and Monitoring

### 6.1 Internal Telemetry

- Product event ingestion route
- Telemetry storage in database
- Server-side event tracking for:
  - activity creation
  - interest
  - partner selection
  - plan confirmation
  - messages
  - reviews
  - reports
  - onboarding completion
  - profile photo uploads
- Backend error telemetry

### 6.2 External Error Monitoring

- Sentry installed in frontend
- Sentry installed in backend
- User context attached in app
- Navigation integration on mobile
- Central backend error capture
- Release/build plumbing prepared for source maps

## 7. Storage and Data

- Supabase Postgres is the main database
- Prisma manages schema and migrations
- Supabase Storage is used for profile photos
- Shared package is used for common types/enums

## 8. Release and Testing Infrastructure

### 8.1 Release Setup

- Dynamic Expo app config
- EAS build profiles:
  - development
  - preview
  - production
- Variant-based app naming
- Variant-based bundle/package IDs
- Metro configured for Sentry support
- Release setup guide exists

### 8.2 QA Documentation

- Closed beta QA checklist exists
- Covers:
  - auth
  - profile
  - discovery
  - matching
  - chat
  - trust/safety
  - push
  - error cases

### 8.3 Smoke Tests

- Lightweight backend smoke test exists
- Exercises a temporary-user lifecycle:
  - register
  - fetch me
  - update profile
  - change password
  - re-login
  - create activity
  - delete activity
  - delete account

## 9. Important Existing Docs

- `frontend/RELEASE_SETUP.md`
- `frontend/CLOSED_BETA_QA.md`
- `backend/SUPABASE_SETUP.md`
- `backend/ENVIRONMENTS.md`
- `backend/SMOKE_TESTS.md`

## 10. Deliberately Not in Scope Yet

These are intentionally not current product features:

- trainer marketplace
- payments
- bookings with pricing/refunds
- subscription monetization
- public web app
- full support/admin auth system beyond the current internal moderation key flow
- deep, fully automated CI test suite

## 11. Current Product Stage

Best description today:

- strong alpha
- close to closed beta
- real core loop already works

What is already real:

- auth
- profile
- discovery
- request posting
- matching
- planning
- chat
- trust
- safety
- moderation
- telemetry
- release groundwork

## 12. Best Next Categories

The biggest remaining categories after current work are:

- closed-beta real-device QA
- deeper automated tests
- stronger admin/support auth
- analytics/crash rollout in real environments
- final polish around deep links, push, and real-user edge cases
