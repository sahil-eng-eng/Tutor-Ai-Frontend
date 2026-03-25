# Frontend API Suggestions

This file is written for the backend developer. It documents every API that the frontend needs but that is not yet available, or where the existing API doesn't match frontend requirements.

---

## 1. SSE Streaming Event Format — IMPLEMENTED ✓

**Status:** Frontend has been fully updated to consume structured JSON SSE events.

**The frontend now expects the SSE stream at `GET /sessions/{id}/segments/{order}/stream` to emit the following JSON event format:**

```
data: {"type": "segment_start", "segment_order": 1, "title": "...", "duration_seconds": 300, "total_segments": 5}

data: {"type": "emotion", "value": "warm"}

data: {"type": "text", "value": "Welcome to today's session on recursion."}

data: {"type": "pause", "duration": 800}

data: {"type": "whiteboard", "action": "add", "content_type": "diagram", "description": "A binary tree diagram", "id": "wb_01"}

data: {"type": "segment_end", "segment_order": 1}

data: {"type": "session_end", "session_id": "uuid"}

data: {"type": "error", "code": "GENERATION_FAILED", "message": "Could not generate content"}
```

**Important:**
- Every event must be valid JSON on the `data:` field
- `text` events must contain ONE complete sentence (not a raw stream of words)
- `emotion` values must be one of: `warm | curious | calm | excited | serious | friendly | neutral`
- `pause.duration` is in **milliseconds**
- When `segment_end` fires, the frontend auto-advances to the next segment after 500ms
- `session_end` terminates the session — do NOT send both `segment_end` and `session_end` for the last segment
- Backend handles N+1 segment prefetch automatically — frontend no longer calls `POST /segments/{order}/generate`
- Token is passed as `?token=` query parameter (EventSource does not support custom headers)

---

## 2. Session Search / Filter Endpoint

**What the frontend needs:**
- The MySessions page has search and filter functionality. The current `GET /sessions` endpoint supports pagination but the frontend needs:
  - `?search=query` — search sessions by title/topic
  - `?status=active|completed|cancelled` — filter by status
  - `?sort=recent|oldest` — sort order

**Expected:** Add query parameters to the existing `GET /sessions` endpoint.

## 3. Confirm Which Boards Are Seeded in the Database

**What the frontend needs:**
The CreateSession page for school students uses a hardcoded list of board names:
- CBSE, ICSE, State Board (MH), State Board (KA), State Board (TN), IB, Cambridge

The session creation API requires `board_id` as a UUID (not a name string). The frontend attempts to look up the UUID by matching the selected board name against `GET /curriculum/boards`, but this only works if the backend has boards seeded with these exact names.

**Request:** Backend should either:
1. Confirm and seed the database with boards matching these names exactly so the name-lookup works, OR
2. The frontend will migrate to use `GET /curriculum/boards` dynamically to populate the board picker — but this requires the backend to have the data

**Expected board structure from `GET /curriculum/boards`:**
```json
{
  "success": true,
  "message": "Boards retrieved",
  "data": [
    { "id": "uuid-here", "name": "CBSE", "board_type": "school", ... },
    { "id": "uuid-here", "name": "ICSE", "board_type": "school", ... }
  ]
}
```

## 4. Confirm Available Voices and Their Labels

**What the frontend needs:**
The CreateSession voice picker shows: Aria, Marcus, Priya, James.
These are static labels. The backend voice IDs from `GET /voices` are UUIDs.

Currently `voice_id: null` is sent for every session because the static UI names don't map to real backend UUIDs.

**Request:** Backend should confirm:
1. What voices are available in the database
2. What their names/labels are

Once confirmed, the frontend will replace the hardcoded voice list with data from `GET /voices`.

---

**Last Updated:** SSE Streaming Architecture Upgrade + ElevenLabs TTS Integration task
