import type { PerMessageDeflateOptions } from "ws";

/**
 * The messages to the clients are compressed (permessage-deflate; every browser can unpack it).
 * They are JSON that repeats itself from message to message, which compresses very well, because
 * what was sent before over the same connection is remembered.
 */
export const COMPRESSION: PerMessageDeflateOptions = {
  // Almost every message is small (a state message is often under 300 bytes): compress those too.
  threshold: 64,
  // Remember the last 4 KB sent instead of 32 KB, and use less memory for the work: about 48 KB per
  // connection to compress instead of about 256 KB. Small messages hardly compress less by it.
  serverMaxWindowBits: 12,
  zlibDeflateOptions: { memLevel: 6 },
  // What the clients send is small and is not remembered between messages: nothing to keep for it.
  clientNoContextTakeover: true,
};
