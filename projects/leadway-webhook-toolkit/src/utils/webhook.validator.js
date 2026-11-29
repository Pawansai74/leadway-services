/**
 * Validate incoming webhook payload.
 */
export function validateWebhookPayload(payload) {
  if (!payload || typeof payload !== "object") {
    return {
      valid: false,
      errors: ["Payload must be a valid object"]
    };
  }

  if (Array.isArray(payload)) {
    return {
      valid: false,
      errors: ["Payload must not be an array"]
    };
  }

  const errors = [];

  if (!payload.event && !payload.type) {
    errors.push("Missing event or type field");
  }

  if (!payload.data && !payload.payload) {
    errors.push("Missing data or payload field");
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Validate webhook source.
 */
export function validateWebhookSource(source) {
  if (!source || typeof source !== "string") {
    return {
      valid: false,
      error: "Webhook source is required"
    };
  }

  return {
    valid: true,
    source: source.trim()
  };
}

/**
 * Validate event name.
 */
export function validateEventName(eventName) {
  if (!eventName || typeof eventName !== "string") {
    return {
      valid: false,
      error: "Event name is required"
    };
  }

  const normalized = eventName.trim();

  if (normalized.length === 0) {
    return {
      valid: false,
      error: "Event name cannot be empty"
    };
  }

  if (normalized.length > 100) {
    return {
      valid: false,
      error: "Event name cannot exceed 100 characters"
    };
  }

  return {
    valid: true,
    eventName: normalized
  };
}
