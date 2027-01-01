'use strict';
// Apply the integration to an existing deployment without replacing its other features.
// The caller backs up the deployment and checks its file hashes before installing output.
function replaceOnce(source, before, after, label) {
  if (!source.includes(before) || source.indexOf(before) !== source.lastIndexOf(before)) {
    throw new Error('Cannot safely adapt ' + label);
  }
  return source.replace(before, after);
}
function adaptIndex(input) {
  let source = input.replace(/\r\n/g, '\n');
  if (source.includes("require('./allfours-forward')")) throw new Error('Forwarding is already installed');
  source = replaceOnce(source, "const crypto = require('crypto');", "const crypto = require('crypto');\nconst { signatureGuard, createWebhookHandler, startJobRunner } = require('./allfours-forward');", 'imports');
  const start = source.indexOf('let _appSecretWarned = false;');
  const handler = "app.post('/webhook', async (req, res) => {";
  const end = source.indexOf(handler);
  if (start < 0 || end <= start || source.indexOf(handler, end + 1) !== -1) throw new Error('Cannot safely locate the original webhook');
  const signatureBlock = source.slice(start, end);
  if (!signatureBlock.includes('crypto.timingSafeEqual') || !signatureBlock.includes("get('whatsapp_app_secret')")) throw new Error('Unexpected signature middleware');
  source = source.slice(0, start) + "app.post('/webhook', publicLimiter, signatureGuard(() => getConfig('whatsapp_app_secret') || process.env.WHATSAPP_APP_SECRET));\n\n" + source.slice(end);
  const originalHeader = handler + "\n  res.sendStatus(200);\n\n  try {\n    const msg = parseWebhook(req.body);\n    if (!msg) return;";
  const runner = (source.includes('const isPrimary =') ? 'if (isPrimary) ' : '') + 'startJobRunner({url:process.env.ALLFOURS_FORWARD_URL, secret:process.env.ALLFOURS_JOB_SECRET});';
  source = replaceOnce(source, originalHeader,
    "app.post('/webhook', createWebhookHandler({\n  getForwardUrl: () => process.env.ALLFOURS_FORWARD_URL || '',\n  parseWebhook,\n  processIncoming,\n}));\n" + runner + "\n\nasync function processIncoming(msg) {\n  try {\n    if (!msg) return;", 'message handler');
  source = replaceOnce(source, "  } catch (err) {\n    logError(err.message, err.stack, { handler: 'webhook-post' });\n  }\n});",
    "  } catch (err) {\n    logError(err.message, err.stack, { handler: 'webhook-post' });\n  }\n}", 'message handler closing');
  return source;
}
function adaptWhatsApp(input) {
  let source = input.replace(/\r\n/g, '\n');
  source = replaceOnce(source, "const GRAPH_API = 'https://graph.facebook.com/v19.0';",
    "const apiVersion = getConfig('whatsapp_api_version') || 'v27.0';\nif (!/^v\\d+\\.\\d+$/.test(apiVersion)) throw new Error('Invalid WHATSAPP_API_VERSION');\nconst GRAPH_API = 'https://graph.facebook.com/' + apiVersion;", 'Graph API version');
  source = replaceOnce(source, "getConfig('whatsapp_verify_token') || process.env.WHATSAPP_VERIFY_TOKEN || 'jarvis-verify-2026'",
    "getConfig('whatsapp_verify_token') || process.env.WHATSAPP_VERIFY_TOKEN", 'verify token');
  source = replaceOnce(source, "if (mode === 'subscribe' && token === verifyToken)", "if (verifyToken && mode === 'subscribe' && token === verifyToken)", 'verification guard');
  return source;
}
module.exports = {adaptIndex, adaptWhatsApp};
