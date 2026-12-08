const DEFAULT_WINDOW_MS = 60 * 1000;
const DEFAULT_MAX_REQUESTS = 60;
const DEFAULT_MAX_CLIENTS = 10_000;

// Keep track of limiter instances so tests can reset all counters.
const limiterStores = new Set();

function normalizeIp(ip) {
  if (typeof ip !== "string") {
    return null;
  }

  const normalized = ip.trim();

  return normalized || null;
}

function getClientIp(req, trustedProxies = []) {
  const remoteAddress = normalizeIp(req.socket?.remoteAddress);

  if (!remoteAddress) {
    return "unknown";
  }

  // Do not trust forwarded headers unless the direct connection
  // is coming from a proxy explicitly configured as trusted.
  if (!trustedProxies.includes(remoteAddress)) {
    return remoteAddress;
  }

  const forwardedFor = req.headers["x-forwarded-for"];

  if (typeof forwardedFor !== "string" || !forwardedFor.trim()) {
    return remoteAddress;
  }

  const forwardedIps = forwardedFor
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);

  const ipChain = [...forwardedIps, remoteAddress];

  // Walk from the nearest proxy toward the original client.
  // The first untrusted IP is the client identifier.
  for (let i = ipChain.length - 1; i >= 0; i--) {
    const ip = ipChain[i];

    if (!trustedProxies.includes(ip)) {
      return ip;
    }
  }

  return remoteAddress;
}

function removeExpiredClients(clients, now) {
  for (const [ip, client] of clients.entries()) {
    if (now >= client.resetAt) {
      clients.delete(ip);
    }
  }
}

export function createRateLimiter(options = {}) {
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const maxRequests = options.maxRequests ?? DEFAULT_MAX_REQUESTS;
  const maxClients = options.maxClients ?? DEFAULT_MAX_CLIENTS;
  const trustedProxies = options.trustedProxies ?? [];

  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new Error("windowMs must be a positive number");
  }

  if (!Number.isInteger(maxRequests) || maxRequests <= 0) {
    throw new Error("maxRequests must be a positive integer");
  }

  if (!Number.isInteger(maxClients) || maxClients <= 0) {
    throw new Error("maxClients must be a positive integer");
  }

  if (!Array.isArray(trustedProxies)) {
    throw new Error("trustedProxies must be an array");
  }

  if (!trustedProxies.every((ip) => typeof ip === "string")) {
    throw new Error("trustedProxies must contain only strings");
  }

  // Each limiter instance has independent storage.
  const clients = new Map();

  limiterStores.add(clients);

  function rateLimit(req, res) {
    const now = Date.now();

    removeExpiredClients(clients, now);

    const clientIp = getClientIp(req, trustedProxies);

    let client = clients.get(clientIp);

    if (!client || now >= client.resetAt) {
      // Remove the oldest stored client if we reached our cap.
      if (!clients.has(clientIp) && clients.size >= maxClients) {
        const oldestClient = clients.keys().next().value;

        if (oldestClient !== undefined) {
          clients.delete(oldestClient);
        }
      }

      client = {
        count: 0,
        resetAt: now + windowMs
      };

      clients.set(clientIp, client);
    }

    client.count += 1;

    const remaining = Math.max(maxRequests - client.count, 0);

    const retryAfter = Math.max(
      Math.ceil((client.resetAt - now) / 1000),
      0
    );

    res.setHeader("X-RateLimit-Limit", maxRequests);
    res.setHeader("X-RateLimit-Remaining", remaining);
    res.setHeader(
      "X-RateLimit-Reset",
      Math.ceil(client.resetAt / 1000)
    );

    if (client.count > maxRequests) {
      res.setHeader("Retry-After", retryAfter);

      res.writeHead(429, {
        "Content-Type": "application/json"
      });

      res.end(
        JSON.stringify({
          success: false,
          error: "Too many requests",
          retryAfter
        })
      );

      return false;
    }

    return true;
  }

  return rateLimit;
}

export function resetRateLimiter() {
  for (const clients of limiterStores) {
    clients.clear();
  }
}