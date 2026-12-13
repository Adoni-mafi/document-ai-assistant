const agentBuckets = new Map();

export const AGENT_LIMITS = {
  maxModelCalls: 6,
  maxToolCalls: 8,
  callTimeoutMs: 60_000,
  requestTimeoutMs: 120_000,
  maxHistoryMessages: 10,
  maxHistoryChars: 8_000,
  maxRequestsPerMinutePerUser: 10,
  pendingActionTtlMs: 15 * 60 * 1000,
};

export function agentUserLimit(req, res, next) {
  const key = req.user?.id || req.ip || 'anonymous';
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerWindow = AGENT_LIMITS.maxRequestsPerMinutePerUser;

  const timestamps = (agentBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxPerWindow) {
    return res.status(429).json({
      error: 'Agent rate limit reached (10 requests per minute). Please wait a moment.',
    });
  }

  timestamps.push(now);
  agentBuckets.set(key, timestamps);
  next();
}