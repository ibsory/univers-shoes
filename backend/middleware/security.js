import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { HttpError } from '../http.js';

const development = process.env.NODE_ENV !== 'production';
const origins = new Set((process.env.FRONTEND_URL ?? '').split(',').map(origin => origin.trim().replace(/\/$/, '')).filter(Boolean));
if (development) ['http://localhost:3000','http://localhost:5500','http://127.0.0.1:5500','http://localhost:5000','http://127.0.0.1:5000'].forEach(origin => origins.add(origin));

export const headers = helmet({
  frameguard: { action: 'deny' },
  strictTransportSecurity: development ? false : undefined,
  contentSecurityPolicy: {
    directives: {
      imgSrc: ["'self'", 'blob:', 'https:'], styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'], connectSrc: ["'self'"],
      upgradeInsecureRequests: development ? null : []
    }
  }
});

export const crossOrigin = cors({
  origin(origin, callback) {
    if (!origin || origins.has(origin)) return callback(null, true);
    callback(new HttpError(403, 'Origine non autorisée.'));
  }
});

export function limiter(windowMs, limit) {
  return rateLimit({
    windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { success: false, message: 'Trop de requêtes. Réessaie dans quelques minutes.' }
  });
}
