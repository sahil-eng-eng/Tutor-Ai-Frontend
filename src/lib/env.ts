const env = {
  API_BASE_URL: import.meta.env.VITE_API_BASE_URL as string,
  WS_BASE_URL: import.meta.env.VITE_WS_BASE_URL as string,
  ELEVENLABS_API_KEY: import.meta.env.VITE_ELEVENLABS_API_KEY as string | undefined,
  ELEVENLABS_MODEL_ID: (import.meta.env.VITE_ELEVENLABS_MODEL_ID as string | undefined) ?? "eleven_multilingual_v2",
} as const;

export default env;
