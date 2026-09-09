import type { ErrorRequestHandler } from 'express';
import { AppError } from '../errors/app-error.js';
import { ZodError } from 'zod';

export const errorHandler: ErrorRequestHandler = (error: unknown, request, response, _next) => {
  void _next;
  const requestId = request.id;

  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        requestId,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The submitted information is invalid.',
        requestId,
        details: { fields: error.flatten().fieldErrors },
      },
    });
    return;
  }

  if (error && typeof error === 'object' && 'name' in error) {
    const errorObj = error as { name?: string; message?: string };
    if (errorObj.name === 'ValidationError' || errorObj.name === 'CastError') {
      response.status(400).json({
        error: {
          code: errorObj.name === 'CastError' ? 'INVALID_IDENTIFIER' : 'VALIDATION_ERROR',
          message: errorObj.message || 'Database validation error occurred.',
          requestId,
        },
      });
      return;
    }
  }

  request.log.error({ err: error }, 'Unhandled request error');
  response.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
      requestId,
    },
  });
};
