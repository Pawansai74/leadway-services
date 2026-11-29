import test from "node:test";
import assert from "node:assert";

import {
  validateWebhookPayload,
  validateWebhookSource,
  validateEventName
} from "./webhook.validator.js";

test("accepts a valid webhook payload", () => {
  const result = validateWebhookPayload({
    event: "lead.created",
    data: { leadId: "LD-1001" }
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test("rejects payload without event or type", () => {
  const result = validateWebhookPayload({
    data: { leadId: "LD-1001" }
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Missing event or type field"));
});

test("rejects payload without data or payload", () => {
  const result = validateWebhookPayload({
    event: "lead.created"
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.includes("Missing data or payload field"));
});

test("rejects arrays as webhook payloads", () => {
  const result = validateWebhookPayload([]);

  assert.equal(result.valid, false);
});

test("validates webhook source", () => {
  const result = validateWebhookSource("leadway-crm");

  assert.equal(result.valid, true);
  assert.equal(result.source, "leadway-crm");
});

test("rejects missing webhook source", () => {
  const result = validateWebhookSource(null);

  assert.equal(result.valid, false);
});

test("accepts a valid event name", () => {
  const result = validateEventName("lead.created");

  assert.equal(result.valid, true);
  assert.equal(result.eventName, "lead.created");
});

test("rejects an empty event name", () => {
  const result = validateEventName("   ");

  assert.equal(result.valid, false);
});

test("rejects event names exceeding 100 characters", () => {
  const result = validateEventName("a".repeat(101));

  assert.equal(result.valid, false);
});
