# Backend Limitations

This file tracks every API that could not be integrated due to backend limitations or unresolved dependencies.

---

## 1. Email / OTP Verification

- **Expected Endpoint:** `POST /auth/verify` (exists) and `POST /auth/resend-verification` (exists)
- **Status:** Endpoints exist. `POST /auth/verify` now expects `{ token }` (fixed ✓) and `POST /auth/resend-verification` now expects `{ email }` body (fixed ✓). Email delivery is still disabled.
- **Why It's Blocked:** Without email delivery, users never receive the verification email. The hooks are ready but the flow is non-functional end-to-end.
- **What Needs to Be Resolved:** Backend must enable email sending and ensure verification tokens are actually delivered.

## 2. Speech / TTS — ElevenLabs API Key Required

- **Context:** Frontend TTS now handled entirely by `@elevenlabs/elevenlabs-js` (ElevenLabs SDK). The backend is NO LONGER responsible for TTS audio synthesis.
- **Status:** Frontend TTS integration complete. `useAudioQueue` hook uses `VITE_ELEVENLABS_API_KEY` env var.
- **Why It Requires Action:** Without `VITE_ELEVENLABS_API_KEY` set in the `.env` file, audio playback is silently skipped (transcript still appears). This is not an error — it is graceful degradation.
- **What Needs to Be Resolved:** Deployment team must add `VITE_ELEVENLABS_API_KEY` to the environment. The backend does NOT need to do anything for TTS.
- **Note:** The old `/speech/enrich` and `/speech/voice-params` backend endpoints are still hooked (hooks exist) but are not used in the active session TTS flow.

## 3. Voice Selection — Real UUID Mapping

- **Expected Endpoint:** `GET /voices` (exists)
- **Status:** Hook exists (`useVoicesListQuery`) but voice picker in CreateSession is hardcoded
- **Why It's Blocked:** The CreateSession page currently shows a hardcoded list of voices (Aria, Marcus, Priya, James) with fake string IDs. The `POST /sessions` API expects a valid backend `voice_id` UUID. Since the UI IDs don't match real backend UUIDs, `voice_id` is sent as `null` during session creation.
- **Impact on Frontend:** Users cannot select a specific voice for their session.
- **What Needs to Be Resolved:** Backend should confirm which voices are available and ensure voice names/labels are consistent so the frontend can match UI labels to real UUIDs.

## 4. School Student Board UUID Resolution

- **Context:** `POST /sessions` requires `board_id` (UUID) for `student` profession
- **Status:** Partially handled — `GET /curriculum/boards` is called in CreateSession to attempt board name → UUID lookup
- **Why It's Blocked:** The curriculum boards API may not have records matching the exact names used in the UI. If no match is found, `board_id` falls back to `null`.
- **What Needs to Be Resolved:** Backend should confirm what board names and IDs are seeded in the database. Frontend should replace the hardcoded board list with dynamic data from `GET /curriculum/boards`.

## 5. Material Upload in CreateSession

- **Expected Endpoint:** `POST /materials/upload` (exists)
- **Status:** Hook exists (`useUploadMaterialMutation`) but the upload dropzone in CreateSession is not wired
- **Why It's Blocked:** This is a frontend task. `material_ids` is sent as empty array `[]` during session creation.
- **What Needs to Be Resolved:** Wire the upload dropzone to `useUploadMaterialMutation`, collect returned material IDs, and include them in `material_ids` on session create.

---

## Recently Resolved (moved to `frontend_api_status.md`)

| What Was Blocked | Resolution |
|---|---|
| `POST /auth/forgot-password` — endpoint did not exist | Backend built it. Now integrated in AuthScreen. |
| `POST /auth/reset-password` — endpoint did not exist | Backend built it. AuthScreen reads `?token=` param on load. |
| `GET /users/me/stats` — endpoint did not exist | Backend built it. Dashboard stats now use real data. |
| SSE token auth via `?token=` query param | Backend added `?token=` support on the SSE route. Limitation is resolved. |
| `GET /sessions/playlists` — endpoint did not exist | Backend built it. Hook `usePlaylistsListQuery` created. |

---

**Last Updated:** Backend Changes Integration task — March 2026
