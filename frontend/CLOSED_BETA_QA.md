# Closed Beta QA

Use this as the minimum pass before sending a build to outside testers.

## 1. Install and launch

- install the `preview` or `production` build on a physical device
- confirm the app opens without a red screen
- confirm the app can reach the configured backend

## 2. Account flow

- register a new account
- verify email with the pasted code path
- log out and log back in
- test forgot password
- test reset password from the code-entry path
- test change password from profile

## 3. Profile completeness

- add a profile photo
- save bio, fitness level, and location
- confirm account readiness updates
- remove and re-add profile photo

## 4. Discovery

- verify `All` listings load
- verify swipe mode still works
- test filter chips
- test `Closest`, `Soonest`, and `Top rated`
- test empty states by narrowing filters
- test “I’m interested” from both card and full profile

## 5. Posting and matching

- create a flexible request
- create a fixed-time request
- review interested candidates
- select a partner
- confirm meetup plan
- confirm chat becomes available

## 6. Session coordination

- send messages in chat
- confirm unread counts update
- confirm plan card appears in chat
- test quick day-of check-ins near a confirmed session

## 7. Trust and safety

- complete a past session outcome flow
- leave a review
- report a user
- block a user
- confirm the admin moderation panel receives the report

## 8. Push notifications

- use `Send Test Push` from profile
- confirm notification arrives on a physical device
- tap the notification and verify it opens the correct chat

## 9. Recovery and failure states

- try login with the wrong password
- try password reset with a bad code
- try editing profile with no location
- try discovery with no nearby listings
- try account deletion with the wrong password

## 10. What testers should report

Ask testers to include:

- device model
- iOS or Android version
- build type (`preview` or `production`)
- what they were doing
- exact error text
- screenshot or screen recording when possible

## Current known local-dev caveats

- email links may still be local/dev-style unless `APP_URL` is set for the build environment
- push testing should be done on a physical device, ideally with an internal build instead of Expo Go
