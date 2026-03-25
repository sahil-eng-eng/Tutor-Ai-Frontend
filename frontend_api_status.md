# Frontend API Integration Status

This file tracks all APIs and their exact integration state in the frontend.

**Status Legend:**
- `Yes` — Fully wired to UI, field-mapped, and functional end-to-end
- `Partial` — Hook created and call attempted but UI form or flow is incomplete
- `Hook ready` — React Query hook exists but is NOT wired to any page/component yet
- `Blocked` — Cannot integrate, see `backend_limitations.md`

---

## Authentication

| API | Endpoint | What It Does | Integrated | Why Not Integrated |
|-----|----------|-------------|------------|--------------------|
| Login | `POST /auth/login` | Authenticates user, stores JWT tokens, redirects to dashboard | Yes | — |
| Register | `POST /auth/register` | Creates new account, stores tokens, redirects to verify screen | Yes | — |
| Logout | `POST /auth/logout` | Clears tokens, invalidates session, redirects to login | Yes | — |
| Get Me | `GET /users/me` | Fetches current user profile — AuthContext, Dashboard, AppLayout, AccountSettings | Yes | — |
| Update Profile | `PUT /users/me` | Updates user profile fields from AccountSettings edit mode | Yes | — |
| Deactivate Account | `DELETE /users/me` | Deactivates account from AccountSettings danger zone | Yes | — |
| Change Password | `POST /auth/change-password` | Hook created (`useChangePasswordMutation`), button exists in AccountSettings | Partial | AccountSettings has a "Change Password" button but no modal or form is wired to collect `current_password` and `new_password`. The hook exists and is ready — the UI form just hasn't been built yet. |
| Forgot Password | `POST /auth/forgot-password` | Sends password reset email — now wired to `useForgotPasswordMutation`. On success shows toast "Check your email". | Yes | — |
| Reset Password | `POST /auth/reset-password` | Resets password using token from email link — now wired to `useResetPasswordMutation`. URL token detected via `?token=` on AuthScreen mount. | Yes | — |
| Verify Email | `POST /auth/verify` | Verifies email with token (schema fixed: now `{ token }` not `{ email, code }`) | Hook ready | Email delivery is still disabled on the backend — users never receive the verification email. See `backend_limitations.md`. |
| Token Refresh | `POST /auth/refresh` | Exchanges refresh token for new access token | Yes | — (handled automatically in axios interceptor) |

## Sessions

| API | Endpoint | What It Does | Integrated | Why Not Integrated |
|-----|----------|-------------|------------|--------------------|
| List Sessions | `GET /sessions` | Fetches paginated sessions for Dashboard recent sessions. Response now includes `subject_name` field — subject filter in MySessions is now functional. | Yes | — |
| **Create Session** | **`POST /sessions`** | **Wired to "Start Session" button. After success, shows animated loader then "Preview Session" button.** | **Yes** | — |
| **Get Session Detail** | **`GET /sessions/{id}`** | **Called inside `SessionPreviewModal` to fetch full session plan (`session_evaluation`, segments, config) before user clicks Start.** | **Yes** | — |
| **Start Session** | **`POST /sessions/{id}/start`** | **Called from "Start Session" button in preview modal (CreateSession). Also called on mount of ActiveSession page. Navigates to `/session/active?session_id={id}`.** | **Yes** | — |
| **Pause Session** | **`POST /sessions/{id}/pause`** | **Wired to the Pause button in ActiveSession. Timer paused locally on double-tap.** | **Yes** | — |
| Complete Session | `POST /sessions/{id}/complete` | Hook created (`useCompleteSessionMutation`) | Hook ready | Auto-complete at last segment end not yet triggered. |
| Cancel Session | `POST /sessions/{id}/cancel` | Hook created (`useCancelSessionMutation`) | Hook ready | Cancel button in ActiveSession settings not wired. |
| **End Session** | **`POST /sessions/{id}/end`** | **Wired to "End" button in ActiveSession. Returns `goodbye_message`. Navigates to `/session/complete`.** | **Yes** | — |
| Update Config | `PATCH /sessions/{id}/config` | Hook created (`useUpdateSessionConfigMutation`) | Hook ready | Settings panel in ActiveSession is not wired. |
| Get Preview | `GET /sessions/{id}/preview` | Hook created (`useSessionPreviewQuery`) | Hook ready | Superseded by `GET /sessions/{id}` for preview modal. |
| Update Evaluation | `PUT /sessions/{id}/evaluation` | Hook created (`useUpdateEvaluationMutation`) | Hook ready | No edit flow for evaluation yet. |
| **Generate Segment** | **`POST /sessions/{id}/segments/{order}/generate`** | **Backend now handles N+1 prefetch automatically. Frontend no longer calls this endpoint during playback. Hook remains available for manual use.** | **Removed from ActiveSession — backend handles automatically** | — |
| Get Playlist | `GET /sessions/playlists/{id}` | Hook created (`usePlaylistDetailQuery`) | Hook ready | No playlist screen exists in the frontend. |

## Interactions

| API | Endpoint | What It Does | Integrated | Why Not Integrated |
|-----|----------|-------------|------------|--------------------|
| **Hand Raise** | **`POST /interactions/hand-raise`** | **Replaced by WebSocket. `sendHandRaise(elapsed)` via WS sends hand raise action. Server responds with `hand_raise_ack` event dispatched to `onHandRaiseAck` handler.** | **Yes (WebSocket)** | — |
| **Submit Doubt** | **`POST /interactions/doubts`** | **Replaced by WebSocket. When hand is raised, chat send submits doubt via `ws.sendChat(msg, true)`. Server responds with `doubt_response` event.** | **Yes (WebSocket)** | — |
| Get Doubts | `GET /interactions/doubts/{session_id}` | Hook created (`useDoubtsQuery`) | Hook ready | No doubts history list in ActiveSession UI yet. |
| **Resolve Doubt** | **`POST /interactions/doubts/resolve`** | **Replaced by WebSocket. Lower-hand calls `ws.sendDoubtResolved()` with stored `activeDoubtId`.** | **Yes (WebSocket)** | — |
| Record Pulse | `POST /interactions/pulse/{id}/record` | Request body updated — now sends `{ focus_level, notes, timestamp_in_session_seconds }` instead of query params. Hook `useRecordPulseMutation` updated. | Hook ready | Direct pulse recording not triggered by UI events yet. |
| Adjust Pulse | `POST /interactions/pulse/{id}/adjust` | Field renamed: `delta` → `adjustment`. Type and hook updated. | Hook ready | Not triggered from UI yet. |
| **Record Activity** | **`POST /interactions/pulse/{id}/activity`** | **Called on all user interaction events: hand_raise, doubt_raised, chat_message, mcq_correct, mcq_incorrect, go_ahead, inactivity (every 30s when idle 2+ min).** | **Yes** | — |
| **Get Pulse** | **`GET /interactions/pulse/{id}`** | **Polled every 30s. Drives the real-time focus meter in the header. Triggers MCQ generation when pulse drops below 50%.** | **Yes** | — |
| **Generate MCQ** | **`POST /interactions/mcq/{session_id}/generate`** | **Auto-triggered when pulse < 50% or user clicks SkipForward. Uses `concept_name` as topic.** | **Yes** | — |
| **Submit MCQ** | **`POST /interactions/mcq/submit`** | **Called when user selects MCQ answer. Shows `celebration_message` or `explanation`. Records mcq_correct/mcq_incorrect activity.** | **Yes** | — |
| **Send Chat** | **`POST /interactions/chat`** | **Replaced by WebSocket. Regular chat sends via `ws.sendChat(msg, false)`. Server responds with `chat_response` event dispatched to `onChatResponse` handler.** | **Yes (WebSocket)** | — |

## Curriculum

| API | Endpoint | What It Does | Integrated | Why Not Integrated |
|-----|----------|-------------|------------|--------------------|
| Get Boards | `GET /curriculum/boards` | Fetched in CreateSession page to resolve board_id UUID for school students | Yes (passive) | — (used to look up board UUID by name during session creation) |
| Get Board Detail | `GET /curriculum/boards/{id}` | Hook created (`useBoardDetailQuery`) | Hook ready | No UI screen displays board details directly. |
| Get Subjects | `GET /curriculum/boards/{id}/subjects` | Hook created (`useSubjectsQuery`) | Hook ready | CreateSession uses a hardcoded subject list instead of dynamic API subjects. A future task should replace the static subject list with this endpoint. |
| Get Chapters | `GET /curriculum/subjects/{id}/chapters` | Hook created (`useChaptersQuery`) | Hook ready | CreateSession uses a hardcoded chapter list. Same reason as subjects above. |
| Get Topics | `GET /curriculum/chapters/{id}/topics` | Hook created (`useTopicsQuery`) | Hook ready | Not used anywhere in the current UI. |
| Get Question Banks | `GET /curriculum/question-banks` | Hook created (`useQuestionBanksQuery`) | Hook ready | No question bank UI screen exists in the frontend yet. |

## Voices

| API | Endpoint | What It Does | Integrated | Why Not Integrated |
|-----|----------|-------------|------------|--------------------|
| List Voices | `GET /voices` | Hook created (`useVoicesListQuery`) | Hook ready | CreateSession shows a hardcoded voice list (Aria, Marcus, Priya, James) with fake IDs. The voice selection currently sends `voice_id: null` to the API. To fix: replace static list with `useVoicesListQuery` data and use real UUIDs. See `backend_limitations.md`. |
| Get Voice Detail | `GET /voices/{id}` | Hook created (`useVoiceDetailQuery`) | Hook ready | Not used anywhere in the current UI. |

## User Stats

| API | Endpoint | What It Does | Integrated | Why Not Integrated |
|-----|----------|-------------|------------|-----------------|
| **Get User Stats** | **`GET /users/me/stats`** | **Fetches hours_studied, day_streak, topics_mastered, avg_score, weekly_hours. Dashboard stat cards now show real values from this endpoint via `useUserStatsQuery`.** | **Yes** | — |

## Materials

| API | Endpoint | What It Does | Integrated | Why Not Integrated |
|-----|----------|-------------|------------|-----------------|
| Upload Material | `POST /materials/upload` | Response now includes `file_size` field. Hook `useUploadMaterialMutation` updated. | Hook ready | CreateSession has an upload dropzone UI but it is not wired to the API. |
| List Materials | `GET /materials` | Response now paginated: `{ materials, total, page, page_size }`. Hook `useMaterialsListQuery(page, pageSize)` updated. | Hook ready | No materials library screen is wired in the frontend yet. |
| Get Material Detail | `GET /materials/{id}` | Hook created (`useMaterialDetailQuery`) | Hook ready | Not used anywhere in the current UI. |
| Delete Material | `DELETE /materials/{id}` | Response now returns `{ id }`. Hook `useDeleteMaterialMutation` updated. | Hook ready | Not used anywhere in the current UI. |

## Speech / TTS

| API | Endpoint | What It Does | Integrated | Why Not Integrated |
|-----|----------|-------------|------------|-----------------|
| Enrich Text | `POST /speech/enrich` | Hook `useSpeechEnrichMutation` created. Types defined. | Hook ready | Not used in UI yet. |
| Voice Params | `POST /speech/voice-params` | Hook `useVoiceParamsMutation` created. Types defined. | Hook ready | Not used in UI yet. |

## Content

| API | Endpoint | What It Does | Integrated | Why Not Integrated |
|-----|----------|-------------|------------|--------------------|
| Generate Content | `POST /sessions/{id}/content/generate` | Hook created (`useGenerateContentMutation`) | Hook ready | Content generation is triggered from the ActiveSession page which is currently static. |
| Get Content | `GET /sessions/{id}/content/{content_id}` | Hook created (`useContentDetailQuery`) | Hook ready | Same — ActiveSession page is static. |
| Generate Notes | `POST /sessions/{id}/content/notes` | Hook created (`useGenerateNotesMutation`) | Hook ready | PostSession page has a "Download Notes" button that is not wired to any API. |
| Download Notes PDF | `GET /sessions/{id}/content/notes/pdf` | Hook created (`useDownloadNotesPdfMutation`) | Hook ready | Same — PostSession page is static. |
| Whiteboard Timeline | `GET /sessions/{id}/content/whiteboard/timeline` | Hook created (`useWhiteboardTimelineQuery`) | Hook ready | ActiveSession page whiteboard is static. |

## 2FA

| API | Endpoint | What It Does | Integrated | Why Not Integrated |
|-----|----------|-------------|------------|--------------------|
| Setup 2FA | `POST /users/me/2fa/setup` | Hook created (`useTwoFactorSetupMutation`) | Hook ready | AccountSettings has a 2FA section in the UI but the enable/disable flow is not wired to any API hook. Needs a dedicated 2FA enable flow with QR code display. |
| Confirm 2FA | `POST /users/me/2fa/confirm` | Response shape updated: now returns `{ message, is_2fa_enabled }`. Hook and type updated. | Hook ready | Same — AccountSettings 2FA UI is not wired. |
| Disable 2FA | `POST /users/me/2fa/disable` | Response shape updated: now returns `{ message, is_2fa_enabled }`. Hook and type updated. | Hook ready | Same — AccountSettings 2FA UI is not wired. |

## WebSocket (Real-Time Session)

| Feature | Endpoint | What It Does | Integrated | Notes |
|---------|----------|-------------|------------|-------|
| **Session WebSocket** | **`WS /ws/session/{session_id}`** | **`useSessionWebSocket` hook manages connection lifecycle. Authenticates on connect via `{ action: "authenticate", token }`. Handles: `hand_raise`, `chat` (doubt and regular), `doubt_resolved`, `go_ahead`, `config_change`, `mcq_answer`, `ping`. Server events dispatched to handlers on ActiveSession.** | **Yes** | 30s keep-alive ping. Handlers: `onHandRaiseAck`, `onDoubtResponse`, `onChatResponse`, `onDoubtResolved`, `onConfigUpdated`, `onCelebration`, `onMcqFeedback`, `onError`. |

## SSE Streaming

| Feature | Endpoint | What It Does | Integrated | Notes |
|---------|----------|-------------|------------|-------|
| **Segment SSE Stream** | **`GET /sessions/{id}/segments/{order}/stream`** | **Structured JSON events: `segment_start`, `emotion`, `text`, `pause`, `whiteboard`, `segment_end`, `session_end`, `error`. Each event drives separate frontend actions: text → transcript + ElevenLabs TTS enqueue, emotion → voice settings update, whiteboard → canvas overlay, segment_end → auto-advance after 500ms delay, session_end → session end state.** | **Yes** | Token passed via `?token=` query param. ElevenLabs TTS plays each `text` event as audio using `@elevenlabs/elevenlabs-js`. Falls back silently if `VITE_ELEVENLABS_API_KEY` not set. |

## ElevenLabs TTS (Frontend-side)

| Feature | Provider | What It Does | Integrated | Notes |
|---------|----------|-------------|------------|-------|
| **Text-to-Speech Audio Queue** | **ElevenLabs API (`@elevenlabs/elevenlabs-js`)** | **`useAudioQueue` hook converts each `text` SSE event sentence to speech using `client.textToSpeech.convert()`. Queues audio items sequentially. Emotion events update voice stability/similarity_boost settings. Voice settings are mapped per emotion from `ELEVENLABS_EMOTION_VOICE_MAP`.** | **Yes** | Requires `VITE_ELEVENLABS_API_KEY` env var. Gracefully skips audio (transcript still shows) if key is absent. Default voice: `ELEVENLABS_DEFAULT_VOICE_ID`. Model: `eleven_multilingual_v2` (overridable via `VITE_ELEVENLABS_MODEL_ID`). |

---

**Summary (as of SSE Streaming Architecture Upgrade + ElevenLabs TTS Integration task):**
- **Fully wired to UI:** Login, Register, Logout, Get Me, Update Profile, Deactivate Account, Token Refresh, List Sessions, Create Session, Get Session Detail (preview modal), Start Session, Pause Session, End Session, Hand Raise (WS), Submit Doubt (WS), Resolve Doubt (WS), Regular Chat (WS), Record Activity, Get Pulse, Generate MCQ, Submit MCQ, SSE Segment Stream (structured JSON events), Session WebSocket, ElevenLabs TTS Audio Queue
- **Backend now handles automatically:** Generate Segment (N+1 prefetch — frontend no longer calls this)
- **Partial:** Change Password (hook exists, form missing)
- **Hook ready — needs page wiring:** Complete Session, Cancel Session, Update Config, Get Preview, Update Evaluation, Get Playlist, Get Doubts, Record Pulse, Adjust Pulse, all Curriculum/Voices/Materials/Content/2FA APIs, PostSession page APIs
- **Not built on backend:** Forgot Password, Reset Password, Dashboard Stats Aggregation, Sessions Playlists List
- **Blocked:** Verify Email / Resend OTP (email delivery disabled)

**Last Updated:** Backend Changes Integration task — March 2026
