import {
  createWebhookMetadata,
  normalizeEventName
} from "../utils/webhook.utils.js";

import {
  validateWebhookPayload,
  validateEventName,
  validateWebhookSource
} from "../utils/webhook.validator.js";

/**
 * Process and normalize an incoming webhook.
 */
export function processIncomingWebhook(payload, source = "unknown") {
  // Validate payload
  const payloadValidation = validateWebhookPayload(payload);

  if (!payloadValidation.valid) {
    return {
      success: false,
      statusCode: 400,
      errors: payloadValidation.errors
    };
  }

  // Extract event name
  const eventName = payload.event || payload.type;

  const eventValidation = validateEventName(eventName);

  if (!eventValidation.valid) {
    return {
      success: false,
      statusCode: 400,
      errors: [eventValidation.error]
    };
  }

  // Validate source
  const sourceValidation = validateWebhookSource(source);

  if (!sourceValidation.valid) {
    return {
      success: false,
      statusCode: 400,
      errors: [sourceValidation.error]
    };
  }

  // Normalize event
  const normalizedEvent = normalizeEventName(eventName);

  // Extract event data
  const eventData = payload.data ?? payload.payload;

  // Create metadata
  const metadata = createWebhookMetadata(
    normalizedEvent,
    sourceValidation.source
  );

  // Standardized webhook object
  return {
    success: true,
    statusCode: 200,
    webhook: {
      metadata,
      event: normalizedEvent,
      data: eventData
    }
  };
}
