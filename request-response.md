# Request & Response Reference

This file is maintained for the backend developer.
It documents every API that has **not yet been fully integrated** on the frontend — including APIs that need to be built, APIs that are blocked by backend limitations, and APIs where the current contract does not fully match what the frontend requires.

**When an API is integrated:** remove it from this file and add it to `frontend_api_status.md`.
**When a new gap is identified:** add it here immediately.

---

## STATUS LEGEND

| Status | Meaning |
|--------|---------|
| `NOT BUILT` | Endpoint does not exist on the backend yet |
| `BLOCKED` | Endpoint exists but cannot be used (email disabled, unclear contract, etc.) |
| `HOOK READY` | React Query hook exists — frontend is ready once backend is confirmed working |
| `FRONTEND PENDING` | Backend is ready — frontend page/form just hasn't been wired yet |
| `MISMATCH` | Endpoint exists but response does not match what the frontend needs |

---

## AUTHENTICATION

---

### POST `/auth/verify`
**Status:** `BLOCKED`
**Why not integrated:** Endpoint exists but email delivery is disabled. Users never receive OTPs. Hook `useVerifyEmailMutation` is ready.

**Frontend will send:**
```json
{
  "token": "123456"
}
```

**Frontend expects:**
```json
{
  "success": true,
  "message": "Email verified successfully",
  "data": {
    "message": "Email verified successfully"
  }
}
```

**What needs to happen before integration:** Backend must enable email/OTP delivery so users actually receive the verification code.

---

### POST `/auth/resend-verification`
**Status:** `BLOCKED`
**Why not integrated:** Same reason as verify email — email delivery disabled. Hook is ready.

**Frontend will send:**
```json
{
  "email": "user@example.com"
}
```

**Frontend expects:**
```json
{
  "success": true,
  "message": "OTP resent",
  "data": {
    "message": "Verification code resent to your email"
  }
}
```

---

### POST `/auth/change-password`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Backend endpoint exists and hook (`useChangePasswordMutation`) is ready. AccountSettings has a "Change Password" button but no modal/form is wired to collect `current_password` and `new_password`. This is a frontend task.

**Frontend will send:**
```json
{
  "current_password": "OldPassword123!",
  "new_password": "NewPassword456!"
}
```

**Frontend expects:**
```json
{
  "success": true,
  "message": "Password changed successfully",
  "data": {
    "message": "Password changed successfully"
  }
}
```

---

## SESSIONS

---

### POST `/sessions/{session_id}/complete`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useCompleteSessionMutation`) is ready. The auto-complete trigger at the last segment end has not been wired yet.

**Frontend will send:** No request body.

**Frontend expects:**
```json
{
  "success": true,
  "message": "Session completed",
  "data": {
    "id": "session-uuid",
    "status": "completed",
    "...": "full SessionResponse"
  }
}
```

**Trigger:** Called automatically when the SSE stream emits `event: session_end`, which signals all segments have completed.

---

### POST `/sessions/{session_id}/cancel`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useCancelSessionMutation`) is ready. The cancel option in the ActiveSession settings panel is not wired.

**Frontend will send:** No request body.

**Frontend expects:**
```json
{
  "success": true,
  "message": "Session cancelled",
  "data": {
    "id": "session-uuid",
    "status": "cancelled",
    "...": "full SessionResponse"
  }
}
```

---

### PATCH `/sessions/{session_id}/config`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useUpdateSessionConfigMutation`) is ready. The settings panel in ActiveSession (mood, voice, language, study level) is rendered but not wired to call the API on changes.

**Frontend will send:**
```json
{
  "mood": "curious",
  "model_personality": "socratic",
  "language": "en",
  "study_level": "intermediate",
  "voice_id": "voice-uuid"
}
```
All fields are optional — only changed fields will be included.

**Frontend expects:**
```json
{
  "success": true,
  "message": "Config updated",
  "data": {
    "session_id": "session-uuid",
    "applied": {
      "mood": "curious"
    }
  }
}
```

---

### GET `/sessions/playlists` — List All Playlists
**Status:** `HOOK READY`
**Why not fully integrated:** Backend has built this endpoint. Hook `usePlaylistsListQuery(page, pageSize)` is ready. The Playlists tab in MySessions still renders static placeholder data — the hook needs to be wired to the UI.

**Frontend will send:** No request body. Authenticated request.
Optional query params: `?page=1&page_size=20`

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "playlists": [
      {
        "id": "playlist-uuid",
        "title": "Complete Calculus Course",
        "total_sessions": 12,
        "completed_sessions": 8,
        "is_complete": false,
        "created_at": "2024-01-15T10:00:00Z"
      }
    ],
    "total": 2,
    "page": 1,
    "page_size": 20
  }
}
```

---

## INTERACTIONS

---

### GET `/interactions/doubts/{session_id}`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useDoubtsQuery`) is ready. No doubts history list exists in the ActiveSession UI yet.

**Frontend will send:** Authenticated `GET` with `session_id` in path.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "doubts": [
      {
        "id": "doubt-uuid",
        "question": "What is the difference between AC and DC?",
        "ai_response": "...",
        "resolved": true,
        "resolution_method": "ai_explanation",
        "created_at": "2024-01-15T10:05:00Z"
      }
    ]
  }
}
```

---

### STRUCTURED `ai_response` FORMAT — Architecture Recommendation
**Context:** WebSocket `doubt_response` and `hand_raise_ack` events return `ai_response` as a plain string.
**Problem:** The frontend renders AI responses with tone styling, text, animation cues, and whiteboard markup. Currently these are parsed by splitting on inline markers (e.g. `[DRAW:...]`, `[PAUSE]`). This is fragile.

**Frontend recommendation — return structured response:**

Instead of:
```json
{
  "ai_response": "Great question! [PAUSE] Let me draw this out. [DRAW: circle] ..."
}
```

Return:
```json
{
  "ai_response": {
    "tone": "encouraging",
    "text": "Great question! Let me draw this out.",
    "pauses": [{ "after_word": 2, "duration_ms": 500 }],
    "whiteboard": [{ "type": "circle", "label": "nucleus", "x": 100, "y": 100 }],
    "animation": "none"
  }
}
```

**Why this matters:**
- The frontend can render tone-appropriate styling without fragile string parsing
- Whiteboard commands are typed and validated
- Pause cues can drive TTS timing accurately
- Easier to extend without breaking existing parsing logic

**Where this applies:**
- WebSocket `hand_raise_ack` event — `message` field
- WebSocket `doubt_response` event — `response` field
- WebSocket `chat_response` event — `response` field
- SSE segment stream — `text` events now carry complete sentences as structured JSON events (see SSE event format below)

---

### POST `/interactions/pulse/{session_id}/record`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useRecordPulseMutation`) is ready. Pulse recording events are not triggered from UI directly (GET pulse is used instead).

**Frontend will send:**
```json
{
  "focus_level": 75,
  "notes": "user actively answering"
}
```

**Frontend expects:**
```json
{
  "success": true,
  "data": { "message": "Pulse recorded" }
}
```

---

### POST `/interactions/pulse/{session_id}/adjust`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useAdjustPulseMutation`) is ready. Not triggered from any UI event yet.

**Frontend will send:**
```json
{
  "adjustment": 10,
  "reason": "correct_answer"
}
```

**Frontend expects:**
```json
{
  "success": true,
  "data": { "message": "Pulse adjusted" }
}
```

---

## CONTENT (POST-SESSION)

The PostSession page is currently fully static. All content APIs have hooks ready but nothing is wired.

---

### POST `/sessions/{session_id}/content/generate`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useGenerateContentMutation`) is ready. PostSession page is static.

**Frontend will send:**
```json
{
  "content_type": "summary"
}
```

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "content_id": "content-uuid",
    "content_type": "summary",
    "content": "...",
    "session_id": "session-uuid"
  }
}
```

---

### GET `/sessions/{session_id}/content/{content_id}`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useContentDetailQuery`) is ready. PostSession page is static.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "content_id": "content-uuid",
    "content_type": "summary",
    "content": "Full session summary text...",
    "created_at": "2024-01-15T11:00:00Z"
  }
}
```

---

### POST `/sessions/{session_id}/content/notes`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useGenerateNotesMutation`) is ready. "Download Notes" button in PostSession is not wired.

**Frontend will send:** No body.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "notes_id": "notes-uuid",
    "content": "# Session Notes\n\n...",
    "session_id": "session-uuid"
  }
}
```

---

### GET `/sessions/{session_id}/content/notes/pdf`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useDownloadNotesPdfMutation`) is ready. "Download Notes" button is not wired.

**Frontend expects:** Binary PDF response with `Content-Type: application/pdf`.
Or a presigned URL to download from:
```json
{
  "success": true,
  "data": {
    "download_url": "https://..."
  }
}
```

---

### GET `/sessions/{session_id}/content/whiteboard/timeline`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useWhiteboardTimelineQuery`) is ready. Whiteboard in ActiveSession is static.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "events": [
      {
        "timestamp_seconds": 45,
        "type": "draw",
        "payload": { "shape": "circle", "label": "nucleus", "x": 100, "y": 100 }
      }
    ]
  }
}
```

---

## CURRICULUM

All curriculum hooks are ready. The frontend uses static hardcoded lists for subjects/chapters in CreateSession. These should eventually be replaced with dynamic API calls.

---

### GET `/curriculum/boards/{board_id}/subjects`
**Status:** `FRONTEND PENDING`
**Current state:** CreateSession shows a hardcoded subject list. Backend endpoint exists.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "subjects": [
      { "id": "subject-uuid", "name": "Physics", "board_id": "board-uuid" }
    ]
  }
}
```

---

### GET `/curriculum/subjects/{subject_id}/chapters`
**Status:** `FRONTEND PENDING`
**Current state:** CreateSession shows a hardcoded chapter list.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "chapters": [
      { "id": "chapter-uuid", "name": "Thermodynamics", "subject_id": "subject-uuid" }
    ]
  }
}
```

---

### GET `/curriculum/chapters/{chapter_id}/topics`
**Status:** `FRONTEND PENDING`
**Current state:** Not used anywhere. Hook ready.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "topics": [
      { "id": "topic-uuid", "name": "First Law of Thermodynamics", "chapter_id": "chapter-uuid" }
    ]
  }
}
```

---

### GET `/curriculum/question-banks`
**Status:** `FRONTEND PENDING`
**Current state:** Hook ready. No question bank screen exists in the frontend yet.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "question_banks": [
      { "id": "qb-uuid", "name": "JEE Main 2023", "subject": "Physics", "total_questions": 200 }
    ]
  }
}
```

---

## VOICES

---

### GET `/voices`
**Status:** `FRONTEND PENDING`
**Current state:** Hook (`useVoicesListQuery`) is ready. CreateSession currently shows a hardcoded voice list with fake IDs. `voice_id` is sent as `null` during session creation.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "voices": [
      {
        "id": "voice-uuid",
        "name": "Aria",
        "gender": "female",
        "accent": "American",
        "preview_url": "https://..."
      }
    ]
  }
}
```

**What needs to happen:** Backend must confirm consistent voice names so the frontend can match UI labels to real UUIDs.

---

## MATERIALS

---

### POST `/materials/upload`
**Status:** `FRONTEND PENDING`
**Current state:** Hook (`useUploadMaterialMutation`) is ready. CreateSession upload dropzone is not wired. `material_ids` is sent as `[]` during session creation.

**Frontend will send:** `multipart/form-data`
```
file: <uploaded file>
```

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "id": "material-uuid",
    "file_name": "my-notes.pdf",
    "file_size": 204800,
    "file_type": "application/pdf",
    "created_at": "2024-01-15T10:00:00Z"
  }
}
```

---

### GET `/materials`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useMaterialsListQuery`) is ready. No materials library screen exists in the frontend.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "materials": [
      {
        "id": "material-uuid",
        "file_name": "my-notes.pdf",
        "file_size": 204800,
        "file_type": "application/pdf",
        "created_at": "2024-01-15T10:00:00Z"
      }
    ],
    "total": 5,
    "page": 1,
    "page_size": 20
  }
}
```

---

### DELETE `/materials/{material_id}`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useDeleteMaterialMutation`) is ready. No UI for deleting materials exists.

**Frontend will send:** Authenticated `DELETE` with `material_id` in path.

**Frontend expects:**
```json
{
  "success": true,
  "data": { "message": "Material deleted" }
}
```

---

## TWO-FACTOR AUTHENTICATION (2FA)

All 2FA hooks are ready. AccountSettings has a 2FA section in the UI but none of the enable/disable flow is wired.

---

### POST `/users/me/2fa/setup`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useTwoFactorSetupMutation`) is ready. AccountSettings 2FA "Enable" button is not wired.

**Frontend will send:** No body.

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "qr_code": "data:image/png;base64,...",
    "secret": "JBSWY3DPEHPK3PXP",
    "message": "Scan the QR code with your authenticator app, then confirm with /2fa/confirm"
  }
}
```

**Flow:** After calling setup, frontend displays QR code for user to scan, then collects a 6-digit code and calls `/2fa/confirm`.

---

### POST `/users/me/2fa/confirm`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useTwoFactorConfirmMutation`) is ready.

**Frontend will send:**
```json
{
  "totp_code": "123456"
}
```

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "message": "2FA enabled successfully",
    "is_2fa_enabled": true
  }
}
```

---

### POST `/users/me/2fa/disable`
**Status:** `FRONTEND PENDING`
**Why not integrated:** Hook (`useTwoFactorDisableMutation`) is ready. AccountSettings 2FA "Disable" button is not wired.

**Frontend will send:**
```json
{
  "totp_code": "123456"
}
```

**Frontend expects:**
```json
{
  "success": true,
  "data": {
    "message": "2FA disabled successfully",
    "is_2fa_enabled": false
  }
}
```

---

## SPEECH / TTS

### Note: Frontend TTS is now handled by ElevenLabs (not backend)
**Status:** `INTEGRATED (frontend-side)`
The frontend no longer calls any backend TTS endpoint for session audio. Audio for each sentence in the SSE stream is generated directly via `@elevenlabs/elevenlabs-js` using `VITE_ELEVENLABS_API_KEY`. The `useAudioQueue` hook manages the sequential TTS playback queue with emotion-driven voice settings.

### POST `/speech/enrich` and POST `/speech/voice-params`
**Status:** `HOOK READY`
**Why not fully integrated:** These endpoints exist on the backend and hooks are wired, but they are not used in the active session TTS flow. TTS is handled client-side via ElevenLabs. These may be useful for future pre-processing of AI responses before display.

---

### POST `/speech/process` and POST `/voices/{id}/synthesize`
**Status:** `BLOCKED — UNCLEAR CONTRACT`
**Endpoints:** `POST /speech/process`, `POST /voices/{id}/synthesize`

These endpoints are mentioned in `api_readme.md` but full request/response schemas are not documented. Cannot create properly typed hooks without clear contracts.

**What needs to happen:** Backend developer must document these endpoints with:
- Full request body schema
- Full response schema
- Whether response is binary audio or a URL
- Supported audio formats
- Rate limits or size constraints

---

*Last updated: Backend Changes Integration task — March 2026*
