import { ERROR_STATUS, type ApiFailure, type ErrorCode } from '@mogzit/contracts';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { z } from 'zod';
import { logger } from '../config/logger.js';

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = () => {
  throw new AppError('NOT_FOUND', 'Resource not found');
};

function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof z.ZodError) {
    const fields: Record<string, string[]> = {};
    for (const issue of err.issues) (fields[issue.path.join('.')] ??= []).push(issue.message);
    return new AppError('VALIDATION_FAILED', 'Check the highlighted fields', fields);
  }
  const type = (err as { type?: string } | null)?.type;
  if (type === 'entity.parse.failed') return new AppError('BAD_REQUEST', 'Malformed JSON');
  if (type === 'entity.too.large') return new AppError('PAYLOAD_TOO_LARGE', 'Body is too large');
  return new AppError('INTERNAL', 'Something went wrong');
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const error = toAppError(err);
  const requestId = String(res.locals.requestId);
  // Only the error class and stack: messages can contain submitted personal data.
  if (error.code === 'INTERNAL') {
    const { name, stack } = err as Error;
    logger.error({ requestId, name, stack: stack?.split('\n').slice(1) }, 'unhandled error');
  }
  const body: ApiFailure = {
    error: { code: error.code, message: error.message, fieldErrors: error.fieldErrors, requestId },
  };
  res.status(ERROR_STATUS[error.code]).json(body);
};
