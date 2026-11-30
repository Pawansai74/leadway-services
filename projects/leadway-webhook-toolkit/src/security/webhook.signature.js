import { createHmac, timingSafeEqual } from "node:crypto";

export function generateWebhookSignature(payload, secret) {
  if (!secret || typeof secret !== "string") {
    throw new Error("Webhook secret is required");
  }

  const signature = createHmac("sha256", secret)
    .update(payload, "utf8")
    .digest("hex");

  return `sha256=${signature}`;
}

export function verifyWebhookSignature(payload, signature, secret) {
  if (!payload || typeof payload !== "string") {
    return false;
  }

  if (!signature || typeof signature !== "string") {
    return false;
  }

  if (!secret || typeof secret !== "string") {
    return false;
  }

  const expectedSignature = generateWebhookSignature(payload, secret);

  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (receivedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(receivedBuffer, expectedBuffer);
}