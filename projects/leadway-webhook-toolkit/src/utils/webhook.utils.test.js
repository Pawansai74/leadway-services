import test from "node:test";
import assert from "node:assert";

import {
  generateWebhookId,
  normalizeEventName,
  parseJsonPayload,
  getWebhookTimestamp,
  createWebhookMetadata
} from "./webhook.utils.js";

test("generates a unique webhook ID", () => {
  const id1 = generateWebhookId();
  const id2 = generateWebhookId();

  assert.ok(id1);
  assert.notEqual(id1, id2);
});

test("normalizes event names", () => {
  assert.equal(
    normalizeEventName("Lead Created"),
    "lead.created"
  );
});

test("returns unknown.event for invalid event names", () => {
  assert.equal(
    normalizeEventName(null),
    "unknown.event"
  );
});

test("parses valid JSON payload", () => {
  const result = parseJsonPayload('{"name":"Test"}');

  assert.equal(result.success, true);
  assert.deepEqual(result.data, { name: "Test" });
});

test("rejects invalid JSON payload", () => {
  const result = parseJsonPayload("{invalid}");

  assert.equal(result.success, false);
  assert.equal(result.error, "Invalid JSON payload");
});

test("generates ISO timestamp", () => {
  const timestamp = getWebhookTimestamp();

  assert.ok(!Number.isNaN(Date.parse(timestamp)));
});

test("creates webhook metadata", () => {
  const metadata = createWebhookMetadata(
    "lead.created",
    "leadway-crm"
  );

  assert.ok(metadata.webhookId);
  assert.equal(metadata.event, "lead.created");
  assert.equal(metadata.source, "leadway-crm");
  assert.ok(metadata.receivedAt);
});
