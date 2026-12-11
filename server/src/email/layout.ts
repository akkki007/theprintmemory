// The one HTML frame every customer email sits in, styled after the site:
// cream paper, a pink header, yellow buttons and stickers, black outlines.
//
// Email clients ignore stylesheets and web fonts, so everything is inline styles
// on tables with system fonts. No remote images: nothing to block, nothing to host.

export const BRAND = {
  paper: '#fffdef',
  paperDeep: '#faf5dc',
  ink: '#141414',
  inkSoft: '#3d3d38',
  muted: '#6f6f66',
  rule: '#e9e6d2',
  pink: '#f4afd3',
  pinkSoft: '#ffd0ee',
  yellow: '#ffd93d',
  yellowSoft: '#ffeb99',
  coralText: '#c8372f',
};

const FONT = "Geist,'Inter',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const HEAD = "'Allo',Geist,'Inter',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

export const escapeHtml = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface LayoutInput {
  businessName: string;
  supportEmail: string;
  siteUrl: string;
  /** Hidden inbox preview text. */
  preheader: string;
  heading: string;
  /** Plain-text intro under the heading (escaped here). */
  intro?: string;
  /** Trusted, already-escaped HTML placed under the intro. */
  contentHtml?: string;
  button?: { label: string; url: string };
  /** Small print under the card, plain text. */
  footnote?: string;
}

/** A label/value list in a cream box, e.g. order number, total, tracking. */
export function detailsBox(rows: Array<[string, string]>): string {
  const tr = rows
    .map(
      ([k, v]) => `<tr>
<td style="padding:7px 0;font:600 12px ${FONT};letter-spacing:.08em;text-transform:uppercase;color:${BRAND.muted};vertical-align:top;width:38%">${escapeHtml(k)}</td>
<td style="padding:7px 0;font:600 15px ${FONT};color:${BRAND.ink};vertical-align:top">${escapeHtml(v)}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;background:${BRAND.paper};border:2px solid ${BRAND.ink};border-radius:12px"><tr><td style="padding:10px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tr}</table></td></tr></table>`;
}

/** The diaries in an order, one row each. */
export function itemsList(items: Array<{ title: string; meta: string }>): string {
  const rows = items
    .map(
      i => `<tr><td style="padding:12px 0;border-bottom:1px solid ${BRAND.rule}">
<div style="font:700 16px ${FONT};color:${BRAND.ink}">${escapeHtml(i.title)}</div>
<div style="font:400 13px ${FONT};color:${BRAND.muted};margin-top:2px">${escapeHtml(i.meta)}</div></td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 4px">${rows}</table>`;
}

export function layoutEmail(l: LayoutInput): string {
  const name = escapeHtml(l.businessName);
  const button = l.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 6px"><tr><td style="background:${BRAND.yellow};border:2px solid ${BRAND.ink};border-radius:999px;box-shadow:3px 3px 0 ${BRAND.ink}">
<a href="${escapeHtml(l.button.url)}" style="display:inline-block;padding:13px 28px;font:700 15px ${FONT};color:${BRAND.ink};text-decoration:none">${escapeHtml(l.button.label)} &rarr;</a></td></tr></table>`
    : '';

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(l.heading)}</title></head>
<body style="margin:0;padding:0;background:${BRAND.paperDeep}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(l.preheader)}&#8199;&zwnj;&#8199;&zwnj;&#8199;&zwnj;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.paperDeep}"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="background:${BRAND.pink};border:2px solid ${BRAND.ink};border-bottom:0;border-radius:18px 18px 0 0;padding:20px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font:800 24px ${HEAD};letter-spacing:-.02em;color:${BRAND.ink}">${name}</td>

</tr></table></td></tr>
<tr><td style="background:#ffffff;border:2px solid ${BRAND.ink};border-top:0;border-radius:0 0 18px 18px;padding:32px 28px 30px;box-shadow:5px 5px 0 ${BRAND.ink}">
<h1 style="margin:0 0 14px;font:800 30px/1.05 ${HEAD};letter-spacing:-.02em;color:${BRAND.ink}">${escapeHtml(l.heading)}</h1>
${l.intro ? `<p style="margin:0 0 6px;font:400 16px/1.55 ${FONT};color:${BRAND.inkSoft}">${escapeHtml(l.intro)}</p>` : ''}
${l.contentHtml ?? ''}
${button}
</td></tr>
<tr><td style="padding:22px 10px 0;text-align:center;font:400 12px/1.6 ${FONT};color:${BRAND.muted}">
${l.footnote ? `<p style="margin:0 0 10px">${escapeHtml(l.footnote)}</p>` : ''}
<p style="margin:0">Questions? Just reply, or write to <a href="mailto:${escapeHtml(l.supportEmail)}" style="color:${BRAND.coralText}">${escapeHtml(l.supportEmail)}</a></p>
<p style="margin:6px 0 0"><a href="${escapeHtml(l.siteUrl)}" style="color:${BRAND.muted}">${escapeHtml(l.siteUrl.replace(/^https?:\/\//, ''))}</a></p>
</td></tr></table></td></tr></table></body></html>`;
}
