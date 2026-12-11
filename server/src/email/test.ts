// Sends the branded emails to one address so you can see them in a real inbox.
//
//   npm run email:test -w server -- you@example.com            # all of them
//   npm run email:test -w server -- you@example.com shipped    # one: code | received | shipped | delivered | cancelled
//
// Uses SMTP_* from .env, so it only shows a real delivery once those are set.

import '../env.ts';
import type { OrderRecord } from '../../../shared/types.ts';
import { emailTransportName, renderCodeEmail, renderEmail, type EmailTemplate, type RenderedEmail } from './index.ts';
import { sendSmtp, smtpFromEnv } from './smtp.ts';

const [to, only] = process.argv.slice(2);
if (!to?.includes('@')) {
  console.error('Usage: npm run email:test -w server -- you@example.com [code|received|shipped|delivered|cancelled]');
  process.exit(2);
}

const cfg = smtpFromEnv();
if (!cfg) {
  console.error('SMTP is not set up: SMTP_HOST, SMTP_USER and SMTP_PASS must all be in .env.');
  process.exit(1);
}

const order = {
  id: 'TPM-TEST0001',
  customer: { name: 'Akshay Nazare', email: to, phone: '+91 90000 00000', address1: '12 Sample Street', city: 'Mumbai', state: 'Maharashtra', postalCode: '400001', country: 'India' },
  items: [{ title: 'Goa with the gang', pages: 24, qty: 1 }, { title: 'Our Shaadi', pages: 40, qty: 2 }],
  totals: { total: 1498 },
  carrier: 'Delhivery',
  trackingNumber: '1234567890123',
  cancelReason: 'Requested by the customer',
} as unknown as OrderRecord;

const all: Record<string, () => RenderedEmail> = {
  code: () => renderCodeEmail(to, order.customer.name, 'signup', '483 920'.replace(' ', ''), 10),
  received: () => renderEmail('order_received' as EmailTemplate, order),
  shipped: () => renderEmail('order_shipped' as EmailTemplate, order),
  delivered: () => renderEmail('order_delivered' as EmailTemplate, order),
  cancelled: () => renderEmail('order_cancelled' as EmailTemplate, order),
};

const names = only ? [only] : Object.keys(all);
for (const n of names) {
  if (!all[n]) {
    console.error(`Unknown email "${n}"`);
    process.exit(2);
  }
  const msg = all[n]();
  await sendSmtp(cfg, { ...msg, subject: `[TEST] ${msg.subject}` });
  console.log(`sent: ${n} → ${to} (${emailTransportName()} config, host ${cfg.host})`);
}
