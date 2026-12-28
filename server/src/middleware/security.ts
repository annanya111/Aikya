import type { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { ERROR_CODES } from '@aikya/shared';
import type { ServerConfig } from '../config/env.js';
import { logger } from '../utils/logger.js';

export function createRoomApiLimiter(config: ServerConfig) {
  return rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    limit: config.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: {
        code: ERROR_CODES.RATE_LIMITED,
        message: 'Too many requests. Please wait a moment and try again.',
      },
    },
  });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  logger.error('Unhandled HTTP error', err);
  res.status(500).json({
    error: {
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Something went wrong. Please try again.',
    },
  });
}
