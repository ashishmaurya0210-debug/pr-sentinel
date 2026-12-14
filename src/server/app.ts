import express, { type Express } from 'express';

// The app is built here and started in index.ts, so tests can use it without opening a port.
export function createApp(): Express {
  const app = express();

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  return app;
}
