import { env } from '../config/env.js';

export const notFoundHandler = (req, res, _next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

const normalizeError = (err) => {
  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    const value = err.keyValue?.[field];
    const message = value
      ? `Duplicate value for ${field}: "${value}" already exists.`
      : `Duplicate value for ${field}.`;
    return {
      statusCode: 409,
      message,
      errors: { [field]: message },
    };
  }

  if (err?.name === 'ValidationError' && err.errors) {
    const errors = {};
    for (const [key, detail] of Object.entries(err.errors)) {
      errors[key] = detail.message;
    }
    return {
      statusCode: 400,
      message: 'Validation failed.',
      errors,
    };
  }

  if (err?.name === 'CastError') {
    return {
      statusCode: 400,
      message: `Invalid ${err.path}: "${err.value}".`,
    };
  }

  if (err?.type === 'entity.parse.failed') {
    return {
      statusCode: 400,
      message: 'Malformed JSON in request body.',
    };
  }

  const statusCode = err?.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
  return {
    statusCode,
    message:
      statusCode === 500 && env.isProduction
        ? 'Internal server error'
        : err?.message || 'Internal server error',
    errors: err?.errors,
  };
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  const { statusCode, message, errors } = normalizeError(err);

  if (!env.isProduction) {
    console.error(`[ERROR] ${statusCode} - ${err.message}`);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
    ...(!env.isProduction && err.stack ? { stack: err.stack } : {}),
  });
};
