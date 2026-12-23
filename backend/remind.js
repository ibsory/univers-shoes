import 'dotenv/config';
import { db } from './config/database.js';

const { WHATSAPP_API_URL: apiUrl, WHATSAPP_API_TOKEN: token, WHATSAPP_TEMPLATE_NAME: template, WHATSAPP_TEMPLATE_LANGUAGE: language = 'fr' } = process.env;
if (!apiUrl || !token || !template || !/^https:\/\/graph\.facebook\.com\//.test(apiUrl)) {
  await db.end();
  throw new Error('Renseigne l’URL HTTPS de WhatsApp Cloud API, le jeton et le modèle approuvé.');
}
try {
  const { rows } = await db.query(`WITH batch AS (
    SELECT id FROM abandoned_carts WHERE consentement AND NOT converti AND relance_count=0
      AND updated_at BETWEEN now() - interval '7 days' AND now() - interval '2 hours'
      AND (relance_verrou_jusqua IS NULL OR relance_verrou_jusqua < now())
    ORDER BY updated_at LIMIT 25 FOR UPDATE SKIP LOCKED
  ) UPDATE abandoned_carts c SET relance_verrou_jusqua=now() + interval '20 minutes'
    FROM batch WHERE c.id=batch.id RETURNING c.id,c.telephone`);
  for (const row of rows) {
    // Record dispatch before the external request so an ambiguous response cannot cause duplicate reminders.
    const claimed = await db.query(`UPDATE abandoned_carts SET relance_count=1, relance_verrou_jusqua=NULL
      WHERE id=$1 AND consentement AND NOT converti AND relance_count=0 RETURNING id`, [row.id]);
    if (!claimed.rowCount) continue;
    try {
      const response = await fetch(apiUrl, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to: row.telephone.replace(/\D/g,''), type: 'template',
          template: { name: template, language: { code: language } } })
      });
      if (!response.ok) throw new Error('WhatsApp HTTP ' + response.status);
    } catch (error) {
      console.error('Relance à vérifier :', row.id, error.message);
      process.exitCode = 1;
    }
  }
  await db.query(`DELETE FROM abandoned_carts WHERE updated_at < now() - interval '30 days'`);
} finally {
  await db.end();
}
