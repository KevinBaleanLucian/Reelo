import jwt from 'jsonwebtoken';

const ALGORITHM = 'HS256';

export function signToken(userId, expiresIn) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { algorithm: ALGORITHM, expiresIn });
}

export function verifyToken(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: [ALGORITHM] });
  const userId = Number(payload.userId);

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Invalid token payload');
  }

  return { ...payload, userId };
}