import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

const isProduction = process.env.NODE_ENV === 'production';
const MINUTE = 60 * 1000;

const byIp = (req) => `ip:${ipKeyGenerator(req.ip)}`;
const byUser = (req) => (req.user ? `user:${req.user.id}` : byIp(req));

function minutesLeft(req) {
  const reset = req.rateLimit?.resetTime;
  if (!reset) return 1;
  return Math.max(1, Math.ceil((reset.getTime() - Date.now()) / MINUTE));
}

const plural = (count) => `${count} minute${count === 1 ? '' : 's'}`;

const messages = {
  attempts: (minutes) => `Too many attempts. Try again in ${plural(minutes)}.`,
  accounts: (minutes) => `Too many accounts created from this network. Try again in ${plural(minutes)}.`,
  action: (minutes) => `You’re doing that too often. Try again in ${plural(minutes)}.`,
  requests: (minutes) => `Too many requests. Try again in ${plural(minutes)}.`,
};

function limiter({ windowMs, limit, keyGenerator = byIp, message, ...options }) {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({ message: message(minutesLeft(req)) });
    },
    ...options,
  });
}

export function loginKey(req) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  return `login:${ipKeyGenerator(req.ip)}:${email}`;
}

export const loginAccountLimiter = limiter({
  windowMs: 15 * MINUTE,
  limit: 5,
  keyGenerator: loginKey,
  skipSuccessfulRequests: true,
  message: messages.attempts,
});

export const loginIpLimiter = limiter({
  windowMs: 15 * MINUTE,
  limit: isProduction ? 50 : 1000,
  message: messages.attempts,
});

export const registerLimiter = limiter({
  windowMs: 60 * MINUTE,
  limit: isProduction ? 5 : 200,
  message: messages.accounts,
});

export const apiLimiter = limiter({
  windowMs: 15 * MINUTE,
  limit: isProduction ? 1000 : 20000,
  message: messages.requests,
});

export const titleSearchLimiter = limiter({
  windowMs: MINUTE,
  limit: 120,
  message: messages.requests,
});

export const friendRequestLimiter = limiter({
  windowMs: 60 * MINUTE,
  limit: 30,
  keyGenerator: byUser,
  message: messages.action,
});

export const messageLimiter = limiter({
  windowMs: MINUTE,
  limit: 30,
  keyGenerator: byUser,
  message: messages.action,
});

export const helpfulLimiter = limiter({
  windowMs: 10 * MINUTE,
  limit: 60,
  keyGenerator: byUser,
  message: messages.action,
});

export const reviewLimiter = limiter({
  windowMs: 60 * MINUTE,
  limit: 30,
  keyGenerator: byUser,
  message: messages.action,
});

export const userSearchLimiter = limiter({
  windowMs: MINUTE,
  limit: 60,
  keyGenerator: byUser,
  message: messages.action,
});