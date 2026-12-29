import { z } from 'zod';

export class HttpError extends Error {
  constructor(status, message, expose = false) {
    super(message);
    this.status = status;
    this.expose = expose === true;
  }
}

export function ok(res, data, message = 'Succès', status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export const requiredText = max => z.string().trim().min(1).max(max);
export const text = max => z.string().trim().max(max);
export const uuid = z.string().uuid();
export const phone = z.string().trim().max(30).transform(value => value.replace(/[\s().-]/g, ''))
  .refine(value => /^(?:\+?221)?[367][0-9]{8}$/.test(value), 'Numéro sénégalais invalide.')
  .transform(value => '+221' + value.slice(-9));

export function slugify(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function audit(client, req, action, entity, adminId = req.admin?.id ?? null) {
  return client.query('INSERT INTO activity_logs(admin_id,action,entite,ip) VALUES($1,$2,$3,$4)',
    [adminId, action, entity, req.ip]);
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    return res.status(400).json({ success: false, message: [issue.path.join('.'), issue.message].filter(Boolean).join(' · ') });
  }
  if (error.code === '23505') return res.status(409).json({ success: false, message: 'Cette valeur est déjà utilisée.' });
  if (error.code === '23503') return res.status(400).json({ success: false, message: 'La catégorie ou la ressource associée est introuvable.' });
  if (['ECONNREFUSED','ETIMEDOUT','ECONNRESET','57P01','57P03','08006'].includes(error.code)) {
    console.error('PostgreSQL indisponible :', error.code);
    return res.status(503).json({ success: false, message: 'Service temporairement indisponible.' });
  }
  const status = error.status >= 400 && error.status <= 599 ? error.status : 500;
  const safe = status < 500 || error.expose === true;
  if (status >= 500) console.error('API:', error.code || error.name);
  return res.status(status).json({ success: false, message: safe ? error.message : 'Service temporairement indisponible.' });
}
