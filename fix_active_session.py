#!/usr/bin/env python3
"""Patches ActiveSession.tsx to fix SSE/audio-queue race conditions."""
import re, sys

fpath = r'src\pages\ActiveSession.tsx'
with open(fpath, 'r', encoding='utf-8') as f:
    content = f.read()

# ── PATCH 1: Insert stable refs before formatTime ───────────────────────────
# These refs let SSE closures read current values without being recreated.
REFS_BLOCK = '''  // Refs that mirror frequently-changing values so SSE handler closures
  // can always read the current value without being recreated.
  const elapsedRef = useRef(0);
  useEffect(() => { elapsedRef.current = elapsed; });
  const segmentsLengthRef = useRef(0);
  useEffect(() => { segmentsLengthRef.current = segments.length; });
  // Track whether session data has loaded at least once so the SSE useEffect
  // can guard on it without putting `session` in its deps array.
  const sessionLoadedRef = useRef(false);
  useEffect(() => { if (session) sessionLoadedRef.current = true; });

'''

FORMAT_TIME_LINE = '  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;'

if 'elapsedRef' not in content:
    if FORMAT_TIME_LINE in content:
        content = content.replace(FORMAT_TIME_LINE, REFS_BLOCK + FORMAT_TIME_LINE)
        print("PATCH 1 applied: inserted stable refs")
    else:
        print("PATCH 1 FAILED: formatTime line not found", file=sys.stderr)
        sys.exit(1)
else:
    print("PATCH 1 skipped: elapsedRef already present")

# ── PATCH 2: Use elapsedRef.current inside SSE text handler ─────────────────
# The SSE onmessage closure is a stale closure — it captures `elapsed` at
# connection time. Use the ref so transcript timestamps are always current.
OLD_TRANSCRIPT = '          setTranscriptLines((prev) => [...prev, { time: formatTime(elapsed), text: parsed.value }]);'
NEW_TRANSCRIPT = '          setTranscriptLines((prev) => [...prev, { time: formatTime(elapsedRef.current), text: parsed.value }]);'

if OLD_TRANSCRIPT in content:
    content = content.replace(OLD_TRANSCRIPT, NEW_TRANSCRIPT)
    print("PATCH 2 applied: fixed stale elapsed in transcript")
elif NEW_TRANSCRIPT in content:
    print("PATCH 2 skipped: already using elapsedRef.current")
else:
    print("PATCH 2 FAILED: transcript line not found", file=sys.stderr)

# ── PATCH 3: Fix connectSSE deps ─────────────────────────────────────────────
# Remove `elapsed`, `segments.length`, and `audioQueue` from deps.
# audioQueue methods are now stable (never change reference).
# elapsed is read via elapsedRef.current.
# segments.length is read via segmentsLengthRef.current.
OLD_DEPS = '  }, [sessionId, currentSegmentOrder, sessionEnded, elapsed, segments.length, audioQueue]);'
NEW_DEPS = '  }, [sessionId, currentSegmentOrder, sessionEnded]);'

if OLD_DEPS in content:
    content = content.replace(OLD_DEPS, NEW_DEPS)
    print("PATCH 3 applied: fixed connectSSE deps")
elif NEW_DEPS in content:
    print("PATCH 3 skipped: deps already correct")
else:
    print("PATCH 3 FAILED: connectSSE deps line not found", file=sys.stderr)

# ── PATCH 4: Fix SSE useEffect deps ─────────────────────────────────────────
# Remove `session` from SSE useEffect deps — `session` changes reference on
# every React Query background poll, causing connectSSE() to fire mid-segment
# and call audioQueue.clear(), which kills all pending audio chunks.
# Instead, guard with sessionLoadedRef.current inside connectSSE.
OLD_SSE_EFFECT = '''  // Connect SSE when segment changes (and session is available)
  useEffect(() => {
    if (!sessionId || !session) return;
    connectSSE();
    return () => {
      sseRef.current?.close();
    };
  }, [sessionId, currentSegmentOrder, session]);'''

NEW_SSE_EFFECT = '''  // Connect SSE when segment changes (and session is available).
  // `session` is intentionally NOT in the deps array — it changes reference
  // on every React Query background poll, which would trigger connectSSE()
  // mid-segment and call audioQueue.clear(), killing pending audio chunks.
  // We guard with sessionLoadedRef.current (set once when session first loads).
  useEffect(() => {
    if (!sessionId || !sessionLoadedRef.current) return;
    connectSSE();
    return () => {
      sseRef.current?.close();
    };
  }, [sessionId, currentSegmentOrder, connectSSE]);'''

if OLD_SSE_EFFECT in content:
    content = content.replace(OLD_SSE_EFFECT, NEW_SSE_EFFECT)
    print("PATCH 4 applied: fixed SSE useEffect deps")
elif 'sessionLoadedRef.current' in content:
    print("PATCH 4 skipped: already using sessionLoadedRef")
else:
    print("PATCH 4 FAILED: SSE useEffect not found", file=sys.stderr)

# ── PATCH 5: Use segmentsLengthRef inside markSegmentEnd handler ─────────────
# `segments.length` was captured as a stale closure dep. Use the ref.
OLD_SEG_LENGTH = '              return next <= segments.length ? next : prev;'
NEW_SEG_LENGTH = '              return next <= segmentsLengthRef.current ? next : prev;'

if OLD_SEG_LENGTH in content:
    content = content.replace(OLD_SEG_LENGTH, NEW_SEG_LENGTH)
    print("PATCH 5 applied: fixed segments.length in markSegmentEnd handler")
elif NEW_SEG_LENGTH in content:
    print("PATCH 5 skipped: already using segmentsLengthRef")
else:
    print("PATCH 5 FAILED: segments.length line not found", file=sys.stderr)

with open(fpath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Done.")
