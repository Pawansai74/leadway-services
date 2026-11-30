import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  generateWebhookSignature,
  verifyWebhookSignature
} from "./webhook.signature.js";

const secret = "test-secret-123";

const payload = JSON.stringify({
  event: "lead.created",
  data: {
    leadId: "LD-1001"
  }
});

describe("Webhook Signature Security", () => {
  it("generates a SHA256 webhook signature", () => {
    const signature = generateWebhookSignature(payload, secret);

    assert.ok(signature.startsWith("sha256="));
  });

  it("verifies a valid signature", () => {
    const signature = generateWebhookSignature(payload, secret);

    assert.equal(
      verifyWebhookSignature(payload, signature, secret),
      true
    );
  });

  it("rejects an invalid signature", () => {
    assert.equal(
      verifyWebhookSignature(payload, "sha256=invalid", secret),
      false
    );
  });

  it("rejects a tampered payload", () => {
    const signature = generateWebhookSignature(payload, secret);

    const tamperedPayload = JSON.stringify({
      event: "lead.created",
      data: {
        leadId: "LD-9999"
      }
    });

    assert.equal(
      verifyWebhookSignature(tamperedPayload, signature, secret),
      false
    );
  });

  it("rejects a signature generated with a different secret", () => {
    const signature = generateWebhookSignature(payload, secret);

    assert.equal(
      verifyWebhookSignature(payload, signature, "wrong-secret"),
      false
    );
  });

  it("rejects a missing signature", () => {
    assert.equal(
      verifyWebhookSignature(payload, null, secret),
      false
    );
  });

  it("rejects a missing secret", () => {
    assert.equal(
      verifyWebhookSignature(payload, "sha256=test", null),
      false
    );
  });

  it("rejects a non-string payload", () => {
    assert.equal(
      verifyWebhookSignature({}, "sha256=test", secret),
      false
    );
  });

  it("throws when generating a signature without a secret", () => {
    assert.throws(
      () => generateWebhookSignature(payload, ""),
      /Webhook secret is required/
    );
  });
});