"""Patch ActiveSession.tsx: replace connectSSE + useEffect with buffer-replay architecture."""
import re

FILE = "src/pages/ActiveSession.tsx"

with open(FILE, "r", encoding="utf-8") as f:
    content = f.read()

# ── Locate the block to replace ──
# Use plain-text markers that definitely exist
start_marker = "SSE streaming"
start_idx = content.find(start_marker)
assert start_idx != -1, "Could not find start marker"
# Walk back to start of the comment line
start_idx = content.rfind("\n", 0, start_idx) + 1

# End after the useEffect that calls connectSSE(0)
end_pattern = r"connectSSE\(0\);\s*\n\s*return \(\) => \{\s*\n\s*sseRef\.current\?\.close\(\);\s*\n\s*\};\s*\n\s*\}, \[sessionId, currentSegmentOrder, connectSSE\]\);"

m = re.search(end_pattern, content[start_idx:])
assert m, f"Could not find end pattern. Searching from {start_idx}"
end_idx = start_idx + m.end()

print(f"Replacing chars {start_idx}..{end_idx} ({end_idx - start_idx} chars)")

NEW_BLOCK = '''\
  // -- SSE streaming -- buffer-replay architecture ---------------------
  // The backend yields ALL events instantly from DB. We buffer them first,
  // then replay into the audio queue. On pause/resume we replay from the
  // saved playbackIndexRef -- no backend re-hit needed.

  // Feed one buffered event into audio queue / UI state.
  const processBufferEvent = useCallback((ev: SSEEvent, idx: number) => {
    switch (ev.type) {
      case "segment_start":
        setWhiteboardItems([]);
        break;
      case "emotion":
        setCurrentEmotion(ev.value);
        audioQueue.setEmotion(ev.value);
        break;
      case "text":
        audioQueue.enqueueText(
          ev.value,
          (cleanText) => setStreamingText(cleanText),
          (cleanText) => {
            // Save progress: next event to resume from
            playbackIndexRef.current = idx + 1;
            setStreamingText("");
            setTranscriptLines((prev) => [
              ...prev,
              { time: formatTime(elapsedRef.current), text: cleanText },
            ]);
          },
        );
        break;
      case "pause":
        audioQueue.enqueueSilence(ev.duration);
        break;
      case "whiteboard":
        setWhiteboardItems((prev) => [
          ...prev,
          { id: ev.id, action: ev.action, content_type: ev.content_type, description: ev.description },
        ]);
        break;
      case "segment_end":
        audioQueue.markSegmentEnd().then(() => {
          setStreamingText("");
          setCurrentSegmentOrder((prev) => {
            const next = prev + 1;
            return next <= segmentsLengthRef.current ? next : prev;
          });
        });
        return false; // stop iteration
      case "session_end":
        setSessionEnded(true);
        setStreamingText("");
        return false;
      case "error":
        return false;
      default:
        break;
    }
    return true; // continue
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Replay buffered events starting at `fromIndex` into the audio queue.
  const replayFromBuffer = useCallback((fromIndex: number) => {
    const buf = sseBufferRef.current;
    // Calibrate speech rate using total remaining words and segment duration
    const segStart = buf.find((e) => e.type === "segment_start");
    if (segStart && segStart.type === "segment_start") {
      const dur = segStart.duration_seconds;
      if (dur > 0) {
        const words = buf
          .slice(fromIndex)
          .filter((e): e is SSEEvent & { type: "text"; value: string } => e.type === "text")
          .reduce((n, e) => n + e.value.split(/\\s+/).length, 0);
        audioQueue.calibrateRate(words, dur);
      }
    }
    for (let i = fromIndex; i < buf.length; i++) {
      if (!processBufferEvent(buf[i], i)) break;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processBufferEvent]);

  // Open SSE, buffer everything, then replay through TTS.
  const connectSSE = useCallback(() => {
    if (!sessionId || sessionEnded) return;
    sseRef.current?.close();
    sseRef.current = null;
    audioQueue.clear();
    setStreamingText("");

    // Fresh buffer for this segment
    sseBufferRef.current = [];
    playbackIndexRef.current = 0;
    lastChunkRef.current = 0;

    const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const base = `${env.API_BASE_URL}/sessions/${sessionId}/segments/${currentSegmentOrder}/stream`;
    const params = new URLSearchParams();
    if (token) params.set("token", token);
    const sseUrl = `${base}?${params.toString()}`;
    const es = new EventSource(sseUrl);

    let replayStarted = false;

    es.onmessage = (event: MessageEvent) => {
      let parsed: SSEEvent;
      try {
        parsed = JSON.parse(event.data as string) as SSEEvent;
      } catch {
        return;
      }
      sseBufferRef.current.push(parsed);

      // Track chunk for page-refresh resilience
      const chunkVal = (parsed as Record<string, unknown>)["chunk"];
      if (typeof chunkVal === "number") lastChunkRef.current = chunkVal;

      // Once we've received the final event, close and replay
      if (parsed.type === "segment_end" || parsed.type === "session_end" || parsed.type === "error") {
        es.close();
        sseRef.current = null;
        if (!replayStarted) {
          replayStarted = true;
          replayFromBuffer(0);
        }
      }
    };

    es.onerror = () => {
      es.close();
      sseRef.current = null;
      // If we haven't replayed yet and we have events, replay now
      if (!replayStarted && sseBufferRef.current.length > 0) {
        replayStarted = true;
        replayFromBuffer(0);
      }
    };

    sseRef.current = es;
  }, [sessionId, currentSegmentOrder, sessionEnded, replayFromBuffer]);

  // Connect SSE when segment changes (and session is available).
  useEffect(() => {
    if (!sessionId || !sessionLoadedRef.current) return;
    connectSSE();
    return () => {
      sseRef.current?.close();
    };
  }, [sessionId, currentSegmentOrder, connectSSE]);'''

content = content[:start_idx] + NEW_BLOCK + content[end_idx:]

with open(FILE, "w", encoding="utf-8") as f:
    f.write(content)

print("Patched successfully!")
