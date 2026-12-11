// Customer emails.
//
// With SMTP_* set (e.g. Gmail + an app password) mail goes out over SMTP. Without
// it — local development — each message is written to server/data/emails/ instead,
// so every email is still fully built, addressed and recorded on the order.

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { formatMoney } from '../../../shared/pricing.ts';
import type { OrderRecord } from '../../../shared/types.ts';
import { courierTrackingUrl } from '../../../shared/admin.ts';
import { DATA_DIR } from '../paths.ts';
import { sendSmtp, smtpFromEnv } from './smtp.ts';
import { detailsBox, escapeHtml, itemsList, layoutEmail } from './layout.ts';

export type EmailTemplate = 'order_received' | 'order_shipped' | 'order_delivered' | 'order_cancelled';

export interface RenderedEmail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailTransport {
  name: string;
  send(message: RenderedEmail): Promise<void> | void;
}

const BUSINESS = {
  name: process.env.BUSINESS_NAME ?? 'theprintmemory',
  supportEmail: process.env.SUPPORT_EMAIL ?? 'support@example.com',
  siteUrl: process.env.PUBLIC_URL?.trim() || 'https://theprintmemory.com',
};

const frame = (input: Omit<Parameters<typeof layoutEmail>[0], 'businessName' | 'supportEmail' | 'siteUrl'>) =>
  layoutEmail({ businessName: BUSINESS.name, supportEmail: BUSINESS.supportEmail, siteUrl: BUSINESS.siteUrl, ...input });

/**
 * Carrier tracking links. Add yours here or set COURIER_TRACKING_URLS to a JSON
 * object of `{ "carrier": "https://…?awb={awb}" }`.
 */
export function courierOverrides(): Record<string, string> {
  try {
    return process.env.COURIER_TRACKING_URLS ? JSON.parse(process.env.COURIER_TRACKING_URLS) : {};
  } catch {
    console.warn('[email] COURIER_TRACKING_URLS is not valid JSON — ignoring');
    return {};
  }
}

const trackingUrl = (carrier: string, awb: string) => courierTrackingUrl(carrier, awb, courierOverrides());

const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'there';

export function renderEmail(template: EmailTemplate, order: OrderRecord): RenderedEmail {
  const to = order.customer.email;
  const hello = `Hi ${firstName(order.customer.name)},`;
  const sign = `\n\n— ${BUSINESS.name}\n${BUSINESS.supportEmail}`;
  const books = order.items.map(i => `  · ${i.title} (${i.pages} pages, ×${i.qty})`).join('\n');
  const itemsHtml = itemsList(order.items.map(i => ({ title: i.title, meta: `${i.pages} pages · ×${i.qty}` })));
  const first = escapeHtml(firstName(order.customer.name));
  const accountUrl = `${BUSINESS.siteUrl}/account`;

  switch (template) {
    case 'order_received':
      return {
        to,
        subject: `${BUSINESS.name}: we have your order ${order.id}`,
        text: `${hello}\n\nThanks — your diary is with us.\n\n${books}\n\nTotal ${formatMoney(order.totals.total)}.\nWe'll email again the moment it ships.${sign}`,
        html: frame({
          preheader: `Order ${order.id} is confirmed. We'll email again the moment it ships.`,
          heading: `Thanks, ${first}! Your diary is with us.`,
          intro: 'We have your photos and your design. Next we print, bind and pack it.',
          contentHtml: itemsHtml + detailsBox([['Order', order.id], ['Total', formatMoney(order.totals.total)]]),
          button: { label: 'View my order', url: accountUrl },
          footnote: "We'll email again the moment it ships.",
        }),
      };

    case 'order_shipped': {
      const link = order.carrier && order.trackingNumber ? trackingUrl(order.carrier, order.trackingNumber) : null;
      const tracking = [
        order.carrier ? `Carrier: ${order.carrier}` : null,
        order.trackingNumber ? `Tracking number: ${order.trackingNumber}` : null,
        link ? `Track it: ${link}` : null,
      ]
        .filter(Boolean)
        .join('\n');
      return {
        to,
        subject: `${BUSINESS.name}: order ${order.id} is on its way`,
        text: `${hello}\n\nYour diary is printed, bound and on its way.\n\n${books}\n\n${tracking}\n\nGoing to:\n${addressLines(order).join('\n')}${sign}`,
        html: frame({
          preheader: `Order ${order.id} has shipped${order.carrier ? ` with ${order.carrier}` : ''}.`,
          heading: 'Your diary is on its way!',
          intro: 'It is printed, bound and with the courier.',
          contentHtml:
            itemsHtml +
            detailsBox(
              [
                ['Order', order.id],
                order.carrier ? (['Carrier', order.carrier] as [string, string]) : null,
                order.trackingNumber ? (['Tracking no.', order.trackingNumber] as [string, string]) : null,
                ['Delivering to', addressLines(order).join(', ')],
              ].filter((r): r is [string, string] => r !== null),
            ),
          button: link ? { label: 'Track my diary', url: link } : { label: 'View my order', url: accountUrl },
        }),
      };
    }

    case 'order_delivered':
      return {
        to,
        subject: `${BUSINESS.name}: order ${order.id} has arrived`,
        text: `${hello}\n\nYour diary has been delivered. We hope it turned out exactly as you pictured it.\n\nIf anything is not right, reply to this email and we'll sort it out.${sign}`,
        html: frame({
          preheader: `Order ${order.id} has been delivered.`,
          heading: 'Your diary has arrived!',
          intro: 'We hope it turned out exactly as you pictured it. If anything is not right, reply to this email and we will sort it out.',
          contentHtml: itemsHtml + detailsBox([['Order', order.id]]),
        }),
      };

    case 'order_cancelled':
      return {
        to,
        subject: `${BUSINESS.name}: order ${order.id} has been cancelled`,
        text: `${hello}\n\nYour order ${order.id} has been cancelled.${order.cancelReason ? `\n\nReason: ${order.cancelReason}` : ''}\n\nAny payment already taken will be refunded to the original method.${sign}`,
        html: frame({
          preheader: `Order ${order.id} has been cancelled.`,
          heading: 'Your order has been cancelled',
          intro: 'Any payment already taken will be refunded to the original method.',
          contentHtml: detailsBox([['Order', order.id], ...(order.cancelReason ? ([['Reason', order.cancelReason]] as Array<[string, string]>) : [])]),
        }),
      };
  }
}

export const addressLines = (order: OrderRecord) =>
  [
    order.customer.name,
    order.customer.address1,
    order.customer.address2,
    `${order.customer.city}, ${order.customer.state} ${order.customer.postalCode}`,
    order.customer.country,
    order.customer.phone,
  ].filter((line): line is string => Boolean(line && line.trim()));

const EMAIL_DIR = path.join(DATA_DIR, 'emails');

/** Writes the message to disk so ops can read what would have been sent. */
const fileTransport: EmailTransport = {
  name: 'file',
  send(message) {
    mkdirSync(EMAIL_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safe = message.to.replace(/[^a-zA-Z0-9@._-]/g, '_');
    writeFileSync(
      path.join(EMAIL_DIR, `${stamp}_${safe}.txt`),
      `To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n`,
    );
    console.log(`[email] ${message.subject} → ${message.to} (written to server/data/emails)`);
  },
};

const smtp = smtpFromEnv();

const smtpTransport: EmailTransport | null = smtp && {
  name: 'smtp',
  async send(message) {
    await sendSmtp(smtp, { ...message, replyTo: BUSINESS.supportEmail.includes('@') && !BUSINESS.supportEmail.endsWith('example.com') ? BUSINESS.supportEmail : undefined });
    console.log(`[email] ${message.subject} → ${message.to} (sent by SMTP)`);
  },
};

let transport: EmailTransport = smtpTransport ?? fileTransport;

/** True when customers actually receive mail (not just a file on the server). */
export const emailDelivers = () => transport.name !== 'file';

/** Swap in a real provider here once one is chosen. */
export function setEmailTransport(next: EmailTransport) {
  transport = next;
}

export const emailTransportName = () => transport.name;

export type CodePurpose = 'signup' | 'login' | 'reset';

/** The one-time code emails used to verify an address and to reset a password. */
export function renderCodeEmail(to: string, name: string, purpose: CodePurpose, code: string, minutes: number): RenderedEmail {
  const what = purpose === 'reset' ? 'reset your password' : purpose === 'signup' ? 'finish creating your account' : 'confirm your email and log in';
  const subject = purpose === 'reset' ? `${code} is your ${BUSINESS.name} password reset code` : `${code} is your ${BUSINESS.name} verification code`;
  const text = `${name ? `Hi ${firstName(name)},` : 'Hi,'}

Use this code to ${what}:

    ${code}

It expires in ${minutes} minutes. If you didn't ask for it, you can ignore this email — nothing changes until the code is used.

— ${BUSINESS.name}`;
  const html = frame({
    preheader: `Your code is ${code}. It expires in ${minutes} minutes.`,
    heading: purpose === 'reset' ? 'Reset your password' : 'Confirm your email',
    intro: `${name ? `Hi ${firstName(name)}, use` : 'Use'} this code to ${what}:`,
    contentHtml: `<p style="margin:22px 0;padding:16px 0;text-align:center;background:#fffdef;border:2px dashed #141414;border-radius:12px;font:800 38px 'Courier New',monospace;letter-spacing:12px;color:#141414">${escapeHtml(code)}</p>`,
    footnote: `It expires in ${minutes} minutes. If you didn't ask for it, you can ignore this email — nothing changes until the code is used.`,
  });
  return { to, subject, text, html };
}

export async function sendCodeEmail(to: string, name: string, purpose: CodePurpose, code: string, minutes: number): Promise<void> {
  await transport.send(renderCodeEmail(to, name, purpose, code, minutes));
}

export async function sendEmail(template: EmailTemplate, order: OrderRecord): Promise<RenderedEmail> {
  const message = renderEmail(template, order);
  await transport.send(message);
  return message;
}
