# Active Session Flow

## Overview

This document describes the complete technical flow of the Active Session page.

**URL:** `http://localhost:8080/session/active?session_id=<uuid>`  
**Component:** `src/pages/ActiveSession.tsx`  
**Entry point:** User clicks "Start Session" from the Create Session or Dashboard page. The app navigates to `/session/active?session_id=<uuid>` where `session_id` is the UUID of the session that was already created via `POST /sessions`.

---

## Page Entry — On Mount

When the page loads, two things happen immediately and in parallel:

### 1. Session Data Fetch
```
GET /sessions/{session_id}
Hook: useSessionDetailQuery(sessionId)
```
Fetches the full session object including all `segments[]`, current `config`, and evaluation data.
This data drives:
- The left panel timeline (segment list with titles and estimated durations)
- The right panel outline (same segment list, showing done/active/upcoming state)
- Session title and subtitle in the header
- Total segment count for progress tracking

### 2. Session Start Call
```
POST /sessions/{session_id}/start
Hook: useStartSessionMutation()
Triggered: useEffect on mount (when sessionId is available)
```
Signals the backend to mark the session as `active`. Must be called before any SSE stream is opened — the backend may not stream until the session is in the active state.

### 3. WebSocket Connection
```
WS: ws://<WS_BASE_URL>/ws/session/{session_id}
Hook: useSessionWebSocket(sessionId, handlers)
Established: immediately when sessionId is available
```
See the [WebSocket section](#websocket-channel) for the full message protocol.

### 4. Pulse Query (Polling)
```
GET /interactions/pulse/{session_id}
Hook: usePulseQuery(sessionId)
Polling: React Query default refetch interval
```
Returns the current attention/focus level as `pulse_percentage` (0–100). This drives the attention meter in the header and triggers MCQs when the value drops below 50%.

---

## SSE Streaming — The Core Content Delivery

Each segment's content is delivered to the frontend via Server-Sent Events (SSE).

### Connection
```
GET /sessions/{session_id}/segments/{segment_order}/stream?token=<access_token>
Browser API: EventSource
```

**Why `?token=`?**  
The browser's native `EventSource` API does not support custom HTTP headers. The access token is passed as a query parameter `?token=<jwt>` instead of an `Authorization` header. The backend must accept this for SSE routes.

**When it connects:**  
Every time `currentSegmentOrder` changes (starts at 1), the `connectSSE()` function closes any existing `EventSource` and opens a new one for the current segment order.

### The Stream Loop

```
es.onmessage = (event) => {
  if (event.data === "[DONE]") → flush buffer, advance segment
  else → append event.data to streamBuffer, update streaming text display
}
```

1. Each `onmessage` event delivers a text chunk (a few words or a sentence fragment).
2. Chunks are accumulated in `streamBufferRef` and rendered live in the "streaming" area of the canvas (the AI is "speaking" this text).
3. When `event.data === "[DONE]"`, the current buffer is flushed as a completed `TranscriptLine` and `advanceSegment()` is called.

### Session End via SSE
```
es.addEventListener("session_end", (event) => { ... })
```
When the backend emits this event, the SSE connection is closed, `sessionEnded = true`, and `goodbyeMessage` is extracted from `event.data.goodbye_message`. The page then shows the goodbye message and navigates to the Post Session page.

### Pre-Generation of Next Segment
```
POST /sessions/{session_id}/segments/{next_order}/generate
Hook: useGenerateSegmentMutation(sessionId)
Triggered: when elapsed progress in current segment >= 75%
```
While the user is listening to the current segment, the frontend watches `elapsed` time relative to the current segment's `duration_seconds`. When 75% of the segment's estimated duration has passed, it calls `generateSegmentMutation.mutate(nextOrder)` to pre-generate the next segment on the backend. This is a one-shot call per segment (tracked via `nextSegmentPreloadedRef`).

---

## WebSocket Channel

### Connection Lifecycle
```
Open → Send authenticate → Receive authenticated → Ready to send/receive
```
1. `ws.onopen` — immediately sends `{ action: "authenticate", token: <jwt_from_localStorage> }`
2. Server responds with `{ type: "authenticated", user_id: "..." }` → sets `isAuthenticated = true`
3. All subsequent sends are blocked until `isAuthenticated` is true.

### Keep-Alive Ping
Every 30 seconds, the client sends `{ action: "ping" }`. The server responds with `{ type: "pong" }`. This prevents the WebSocket from timing out.

### Client → Server Messages

| Action | Payload | When |
|--------|---------|------|
| `authenticate` | `{ action, token }` | On WebSocket open |
| `ping` | `{ action }` | Every 30s |
| `hand_raise` | `{ action, timestamp }` | User taps the hand raise button |
| `doubt_resolved` | `{ action }` | User lowers hand after a doubt |
| `chat` | `{ action, message, is_doubt: true }` | User sends a message while hand is raised |
| `chat` | `{ action, message, is_doubt: false }` | User sends a message with hand down |
| `go_ahead` | `{ action }` | Internal — sent if needed to signal continuation |
| `config_change` | `{ action, changes: {...} }` | Session config change in settings panel |
| `mcq_answer` | `{ action, is_correct: bool }` | After MCQ is submitted |

### Server → Client Messages

| Type | Payload | Effect on UI |
|------|---------|-------------|
| `authenticated` | `{ user_id }` | Sets `isAuthenticated = true` |
| `hand_raise_ack` | `{ message, session_paused }` | Appends AI message to chat history |
| `doubt_response` | `{ response, doubt_id }` | Sets `activeDoubtId`, appends AI response to chat |
| `chat_response` | `{ response, timestamp }` | Appends AI response to chat |
| `doubt_resolved` | `{ message }` | Appends AI message to chat (confirmation) |
| `config_updated` | `{ applied }` | Config change confirmed |
| `celebration` | `{ message, score_delta }` | Celebration toast/animation |
| `mcq_feedback` | `{ message, explanation }` | MCQ feedback channel |
| `pong` | `{}` | Keepalive confirmation (no UI effect) |
| `error` | `{ message }` | Error handler callback |

---

## Timer

```typescript
useEffect(() => {
  if (isPaused || handRaised || sessionEnded) return;
  const timer = setInterval(() => setElapsed((e) => e + 1), 1000);
  return () => clearInterval(timer);
}, [isPaused, handRaised, sessionEnded]);
```

- `elapsed` is a seconds counter that starts at 0 on mount.
- The timer **stops** when the session is paused, when the hand is raised, or when the session has ended.
- `elapsed` is passed to activity records as `timestamp_in_session_seconds`.
- It's also used to derive the current segment progress percentage for the pre-generation trigger.

---

## Inactivity Tracking

```typescript
useEffect(() => {
  const interval = setInterval(() => {
    const idleSeconds = elapsed - lastInteractionRef.current;
    if (idleSeconds >= 120 && !isPaused && !handRaised) {
      recordActivity("inactivity");
    }
  }, 30000);
}, [elapsed, isPaused, handRaised, recordActivity]);
```

Every 30 seconds, the system checks if the user has been idle for 120 seconds or more (no hand raise, no chat message, no MCQ answer). If so, it records an `inactivity` activity event.

Any user interaction resets `lastInteractionRef.current = elapsed`.

**Activity Record API:**
```
POST /interactions/pulse/{session_id}/activity
Hook: useRecordActivityMutation(sessionId)
Payload: { activity_type: ActivityType, timestamp_in_session_seconds: number }
```

---

## Hand Raise Flow

### Raising Hand
1. User taps the hand button.
2. `handRaised = true` — timer stops, right panel switches to "chat".
3. `recordActivity("hand_raise")` → `POST /interactions/pulse/{id}/activity`
4. `ws.sendHandRaise(elapsed)` → `{ action: "hand_raise", timestamp: elapsed }`
5. Server responds with `hand_raise_ack` → `{ message, session_paused: true }`
6. `message` is appended to chat history as an AI message.
7. The user can now type a question/doubt in the chat panel.

### Submitting a Doubt (hand is raised)
1. User types a message and presses Send.
2. Message is added to `chatHistory` as a user message.
3. `recordActivity("doubt_raised")` → activity recorded.
4. `ws.sendChat(msg, true)` → `{ action: "chat", message: msg, is_doubt: true }`
5. Server responds with `doubt_response` → `{ response, doubt_id }`
6. `activeDoubtId` is set with the returned `doubt_id`.
7. `response` is appended to chat history as an AI message.

### Lowering Hand
1. User taps the hand button again.
2. If `activeDoubtId` is set: `ws.sendDoubtResolved()` → `{ action: "doubt_resolved" }`
3. Server responds with `doubt_resolved` → `{ message }` → appended to chat.
4. `activeDoubtId = null`, `handRaised = false`.
5. `recordActivity("go_ahead")` → activity recorded.
6. Timer and SSE streaming resume.

---

## Regular Chat Flow (no hand raise)

1. User types a message with hand down and presses Send.
2. Message added to `chatHistory` as a user message.
3. `recordActivity("chat_message")` → activity recorded.
4. `ws.sendChat(msg, false)` → `{ action: "chat", message: msg, is_doubt: false }`
5. Server responds with `chat_response` → `{ response, timestamp }`
6. `response` appended to chat history as an AI message.

---

## MCQ Flow

### Trigger
MCQs are triggered automatically when `pulseData.data.pulse_percentage < 50`. The `usePulseQuery` hook continuously polls the backend for the pulse value. When it drops below 50%, `handleGenerateMcq()` is called.

### Generation
```
POST /sessions/{session_id}/generate-mcq
Hook: useGenerateMcqMutation(sessionId)
Payload: concept_name (from session data)
```
Response: `{ questions: McqQuestion[] }` — the first question is extracted.

### Display
When `showMcq = true`, the right panel automatically switches to `"mcq"` mode. The question and answer options are displayed.

### Submission
```
POST /interactions/submissions
Hook: useSubmitMcqMutation()
Payload: { session_id, question_id, user_answer: "A" | "B" | "C" | "D" }
```
Response: `{ is_correct, explanation, celebration_message }`

After submit:
- If correct → `recordActivity("mcq_correct")`
- If incorrect → `recordActivity("mcq_incorrect")`
- `mcqResult` is set and the explanation is shown in the MCQ panel.

---

## Pause Flow

1. User clicks Pause button.
2. `isPaused = true` — timer stops, SSE continues (backend does not pause SSE).
3. `pauseMutation.mutate(sessionId)` → `POST /sessions/{id}/pause`
4. Clicking Play again sets `isPaused = false` — timer resumes.

Note: There is no corresponding "resume" API call — the timer simply restarts locally.

---

## End Session Flow

1. User clicks the End Session button (or SSE emits `session_end`).

**Via button click:**
```
POST /sessions/{session_id}/end
Hook: useEndSessionMutation()
```
Response: `{ goodbye_message }` — set as `goodbyeMessage`.

**Via SSE `session_end` event:**
The SSE stream emits `event: session_end` with `data: { goodbye_message: "..." }` at the very end of the last segment. This also triggers:
- `sessionEnded = true`
- `goodbyeMessage` set from SSE data
- Timer stops (because `sessionEnded` is true)

**Navigation:**
After setting the goodbye message, the app navigates to `ROUTES.POST_SESSION` (`/session/complete`).

---

## Attention Meter

Located in the header, the attention meter reflects `pulseData?.data?.pulse_percentage` from the periodic `GET /interactions/pulse/{session_id}` poll.

| Range | Color |
|-------|-------|
| > 70% | Green (`text-success`) |
| 50–70% | Yellow (`text-warning`) |
| < 50% | Red (`text-destructive`) |

When the meter drops below 50%, an MCQ is automatically generated and displayed.

---

## 3-Panel Layout

```
┌──────────────────────────────────────────────────────────┐
│  Header: session title, timer, attention meter, controls  │
├──────────────┬───────────────────────────┬───────────────┤
│  Left Panel  │      Canvas (center)      │  Right Panel  │
│  (Timeline)  │  ─ Transcript/streaming   │  Mode switcher│
│              │  ─ Whiteboard area        │  ─ Outline    │
│  Segment     │                           │  ─ MCQ        │
│  timeline    │                           │  ─ Chat       │
│  with        │                           │  ─ Notes      │
│  progress    │                           │               │
└──────────────┴───────────────────────────┴───────────────┘
```

### Panel Visibility Rules
- Both panels can be toggled via the collapse buttons in the header
- "Expand" button hides both panels for a full-focus canvas view
- On mobile (< 768px), only one panel is visible at a time — controlled by `mobilePanel` state (`"canvas"` | `"left"` | `"right"`)
- When hand is raised → right panel auto-switches to "chat"
- When MCQ triggers → right panel auto-switches to "mcq"

---

## State Summary

| State variable | Purpose |
|----------------|---------|
| `sessionId` | From `?session_id=` URL query param |
| `currentSegmentOrder` | Which segment is currently streaming (1-indexed) |
| `transcriptLines` | Completed transcript lines (flushed after each `[DONE]`) |
| `streamingText` | Live accumulating SSE text (in-progress chunk) |
| `sessionEnded` | True after `session_end` SSE event or End button |
| `goodbyeMessage` | Farewell message shown at session end |
| `elapsed` | Timer in seconds — stopped when paused/handRaised/ended |
| `handRaised` | Whether the user has their hand up |
| `activeDoubtId` | ID of the currently open doubt thread |
| `isPaused` | Local pause state |
| `showMcq` | Whether MCQ panel is visible |
| `mcqQuestion` | Current MCQ question data |
| `mcqResult` | Result after MCQ submission |
| `rightPanel` | Active right panel mode: outline/mcq/chat/notes |
| `chatHistory` | All user + AI messages |
| `attentionLevel` | Current pulse value (0–100) |
| `isMobile` | Viewport < 768px |

---

## API Calls Summary

| Endpoint | Method | Hook | When Called |
|----------|--------|------|-------------|
| `/sessions/{id}` | GET | `useSessionDetailQuery` | On mount, continuous |
| `/sessions/{id}/start` | POST | `useStartSessionMutation` | Once on mount |
| `/sessions/{id}/segments/{order}/stream` | SSE | `EventSource` | On each segment start |
| `/sessions/{id}/segments/{order}/generate` | POST | `useGenerateSegmentMutation` | At 75% of current segment |
| `/sessions/{id}/pause` | POST | `usePauseSessionMutation` | On Pause button click |
| `/sessions/{id}/end` | POST | `useEndSessionMutation` | On End button click |
| `/interactions/pulse/{id}` | GET | `usePulseQuery` | Continuous polling |
| `/interactions/pulse/{id}/activity` | POST | `useRecordActivityMutation` | On user interactions |
| `/sessions/{id}/generate-mcq` | POST | `useGenerateMcqMutation` | When pulse < 50% |
| `/interactions/submissions` | POST | `useSubmitMcqMutation` | On MCQ answer select |
| `WS /ws/session/{id}` | WebSocket | `useSessionWebSocket` | Entire session duration |

---

*Last Updated: Backend Changes Integration task — March 2026*
