const {test} = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {Script} = require('node:vm');
const {adaptIndex, adaptWhatsApp} = require('../ops/adapt-allfours.cjs');
const base = '8e7b985236319913a0d4b9fb6ac463676a067b7c';
const original = file => execFileSync('git',['show',base+':apps/memorae/src/'+file],{encoding:'utf8'}).replace(/\r\n/g,'\n');
test('the adapter preserves the original message processing body exactly',()=>{
 const source=original('index.js'), adapted=adaptIndex(source);
 const bodyStart="    if (!msg) return;",bodyEnd="    logError(err.message, err.stack, { handler: 'webhook-post' });";
 const body=s=>s.slice(s.indexOf(bodyStart),s.indexOf(bodyEnd)+bodyEnd.length);
 assert.equal(body(adapted),body(source));
 assert.doesNotThrow(()=>new Script(adapted));
 assert.match(adapted,/signatureGuard/);assert.doesNotMatch(adapted,/_appSecretWarned/);
});
test('cluster deduplication, developer routes and queue imports survive adaptation; only the primary worker runs jobs',()=>{
 let source=original('index.js').replace("const express = require('express');",'const isPrimary = process.env.NODE_APP_INSTANCE === "0";\nconst express = require(\'express\');\nconst {enqueueMessage} = require(\'./queue\');');
 const dedup="\n    if (await isMessageProcessed(msg.messageId)) return;\n";
 source=source.replace('    if (!msg) return;','    if (!msg) return;'+dedup).replace("app.get('/webhook', verifyWebhook);","app.use('/developer', developerRouter);\napp.get('/webhook', verifyWebhook);");
 const adapted=adaptIndex(source);
 assert.ok(adapted.includes(dedup));assert.match(adapted,/require\('\.\/queue'\)/);assert.match(adapted,/app.use\('\/developer', developerRouter\)/);
 assert.match(adapted,/if \(isPrimary\) startJobRunner/);assert.doesNotThrow(()=>new Script(adapted));
});
test('unexpected or already adapted code is rejected instead of overwritten',()=>{
 const source=original('index.js');assert.throws(()=>adaptIndex(source.replace('let _appSecretWarned = false;','let changed = true;')));
 assert.throws(()=>adaptIndex(adaptIndex(source)),/already installed/);
 const whatsapp=adaptWhatsApp(original('whatsapp.js'));assert.match(whatsapp,/v27\.0/);assert.doesNotMatch(whatsapp,/jarvis-verify-2026/);
 assert.doesNotThrow(()=>new Script(whatsapp));assert.throws(()=>adaptWhatsApp(whatsapp));
});
