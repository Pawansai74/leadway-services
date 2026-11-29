import { randomUUID } from "node:crypto";

/**
 * Generate a unique ID for each webhook event.
 */
export function generateWebhookId() {
  return randomUUID();
}

/**
 * Normalize event names into a consistent format.
 */
export function normalizeEventName(eventName) {
  if (!eventName || typeof eventName !== "string") {
    return "unknown.event";
  }

  return eventName
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "");
}

/**
 * Safely parse JSON payloads.
 */
export function parseJsonPayload(payload) {
  try {
    return {
      success: true,
      data: JSON.parse(payload),
      error: null
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      error: "Invalid JSON payload"
    };
  }
}

/**
 * Get a standardized ISO timestamp.
 */
export function getWebhookTimestamp() {
  return new Date().toISOString();
}

/**
 * Extract a header value safely.
 */
export function getHeaderValue(headers, headerName) {
  if (!headers || !headerName) {
    return null;
  }

  const value = headers[headerName.toLowerCase()];

  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value ?? null;
}

/**
 * Create standardized webhook metadata.
 */
export function createWebhookMetadata(eventName, source = "unknown") {
  return {
    webhookId: generateWebhookId(),
    event: normalizeEventName(eventName),
    source,
    receivedAt: getWebhookTimestamp()
  };
}
