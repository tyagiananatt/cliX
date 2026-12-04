import type { Request, Response, NextFunction } from 'express';

export function errorHandler(
  err: Error & { status?: number; code?: string },
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[Error]', err.message);
  if (err.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'Uploaded file exceeds maximum allowed size.' });
    return;
  }
  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
}
