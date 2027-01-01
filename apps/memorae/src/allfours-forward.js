'use strict';
const crypto = require('node:crypto');

function validSignature(raw, signature, secret) {
  if (!secret || !Buffer.isBuffer(raw) || typeof signature !== 'string' || !/^sha256=[a-f0-9]{64}$/.test(signature)) return false;
  const expected = crypto.createHmac('sha256', secret).update(raw).digest();
  const actual = Buffer.from(signature.slice(7), 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
function signatureGuard(getSecret) {
  return (req, res, next) => {
    let secret;
    try { secret = getSecret(); } catch { return res.sendStatus(503); }
    if (!secret) return res.status(503).json({error:'WhatsApp app secret is required'});
    if (!validSignature(req.rawBody, req.headers['x-hub-signature-256'], secret)) return res.sendStatus(403);
    next();
  };
}
function isAllFours(message) {
  const text = (message.text?.body || '').trim();
  const button = message.button?.payload || message.interactive?.button_reply?.id || message.interactive?.list_reply?.id || '';
  return /^(?:ALLFOURS|ALL FOURS)/i.test(text) || /^AF:/i.test(button);
}
function routing(body, enabled) {
  // Keep the original parser's behavior while forwarding is off.
  if (!enabled) return {forward:false, jarvis:[body]};
  let forward = false;
  const jarvis = [];
  for (const entry of body.entry || []) for (const change of entry.changes || []) {
    const value = change.value || {};
    if (value.statuses?.length) forward = true;
    for (const message of value.messages || []) {
      const exclusive = isAllFours(message);
      if (exclusive || /^(STOP|UNSUBSCRIBE)$/i.test((message.text?.body || '').trim())) forward = true;
      if (!exclusive) {
        const contact = value.contacts?.find(c => c.wa_id && c.wa_id === message.from || c.user_id && c.user_id === message.from_user_id);
        jarvis.push({...body, entry:[{...entry, changes:[{...change, value:{...value, messages:[message], contacts:contact?[contact]:[]}}]}]});
      }
    }
  }
  return {forward, jarvis};
}
async function forwardRaw(url, rawBody, signature, options = {}) {
  const target = new URL(url);
  if (target.protocol !== 'https:' || target.username || target.password) throw new Error('Invalid All Fours forwarding URL');
  const transport = options.fetch || fetch;
  const sleep = options.sleep || (ms => new Promise(resolve => setTimeout(resolve, ms)));
  // Initial request plus three retries. Never follow a redirect with a signed payload.
  for (let attempt = 0; attempt < 4; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs || 5000);
    try {
      const response = await transport(target.href, {method:'POST', redirect:'error',
        headers:{'Content-Type':'application/json', 'X-Hub-Signature-256':signature}, body:rawBody, signal:controller.signal});
      await response.body?.cancel();
      if (response.ok) return true;
      if (response.status < 500 && response.status !== 429) return false;
    } catch { /* Outages must remain isolated from Jarvis. */ }
    finally { clearTimeout(timer); }
    if (attempt < 3) await sleep(250 * 2 ** attempt);
  }
  return false;
}
function createWebhookHandler({getForwardUrl, parseWebhook, processIncoming, forward = forwardRaw, schedule = fn => setImmediate(fn), warn = console.warn}) {
  const background = task => schedule(() => { void task().catch(() => warn('[WEBHOOK] Background task failed')); });
  return (req, res) => {
    // The signature middleware has accepted the original bytes before this runs.
    res.sendStatus(200);
    background(async () => {
      const url = getForwardUrl();
      const plan = routing(req.body, Boolean(url));
      if (plan.forward) background(async () => {
        const ok = await forward(url, req.rawBody, req.headers['x-hub-signature-256']);
        if (!ok) warn('[WEBHOOK] All Fours forwarding failed after bounded retries');
      });
      for (const body of plan.jarvis) {
        const message = parseWebhook(body);
        if (message) {
          try { await processIncoming(message); }
          catch { warn('[WEBHOOK] Jarvis message processing failed'); }
        }
      }
    });
  };
}
function startJobRunner({url, secret, transport = fetch, interval = setInterval, warn = console.warn}) {
  if (!url || !secret) return null;
  if (secret.length < 32) { warn('[WEBHOOK] All Fours job secret is too short'); return null; }
  let endpoint;
  try {
    const target = new URL(url);
    if (target.protocol !== 'https:' || target.username || target.password) throw new Error('Invalid URL');
    endpoint = new URL('/internal/whatsapp/jobs', target).href;
  } catch { warn('[WEBHOOK] Invalid All Fours runner URL'); return null; }
  let busy = false;
  const timer = interval(async () => {
    if (busy) return;
    busy = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await transport(endpoint, {method:'POST', redirect:'error',
        headers:{Authorization:'Bearer ' + secret}, signal:controller.signal});
      await response.body?.cancel();
      if (!response.ok) warn('[WEBHOOK] All Fours job runner unavailable');
    } catch { warn('[WEBHOOK] All Fours job runner unavailable'); }
    finally { clearTimeout(timeout); busy = false; }
  }, 30000);
  timer.unref?.();
  return timer;
}
module.exports = {validSignature, signatureGuard, routing, forwardRaw, createWebhookHandler, startJobRunner};
