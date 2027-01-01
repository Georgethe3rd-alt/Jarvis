const {test} = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const {validSignature, signatureGuard, routing, forwardRaw, createWebhookHandler, startJobRunner} = require('../src/allfours-forward');
const secret = 'fixture-secret';
const sign = raw => 'sha256=' + crypto.createHmac('sha256',secret).update(raw).digest('hex');
const message = (id,text) => ({id,from:'18685550001',text:{body:text},type:'text'});
const payload = messages => ({entry:[{changes:[{value:{messages,contacts:[{wa_id:'18685550001',profile:{name:'Tester'}}]}}]}]});

// Load the real legacy parser without starting Jarvis or connecting to its database.
const moduleFixture={exports:{}};
vm.runInNewContext(readFileSync(require.resolve('../src/whatsapp'),'utf8'),{module:moduleFixture,process:{env:{}},require:name=>name==='./db'?{prepare:()=>({get:()=>undefined})}:{},console});
const parseWebhook=moduleFixture.exports.parseWebhook;

test('signature verification rejects missing secrets, unequal lengths and changed raw bytes',()=>{
 const raw=Buffer.from('{ "entry": [] }'),signature=sign(raw);
 assert.equal(validSignature(raw,signature,secret),true);
 for(const candidate of [undefined,'','sha256=0','sha256='+'0'.repeat(64)])assert.equal(validSignature(raw,candidate,secret),false);
 assert.equal(validSignature(raw,signature,''),false);
 assert.equal(validSignature(Buffer.from('{"entry":[]}'),signature,secret),false);
 let next=0,status;
 const res={sendStatus:n=>{status=n},status(n){status=n;return this},json(){}};
 signatureGuard(()=>undefined)({rawBody:raw,headers:{}},res,()=>next++);assert.equal(status,503);assert.equal(next,0);
 signatureGuard(()=>{throw new Error('db')})({rawBody:raw,headers:{}},res,()=>next++);assert.equal(status,503);assert.equal(next,0);
});
test('disabled forwarding preserves the original payload and ordinary Jarvis parser',()=>{
 const body=payload([message('normal','Hello Jarvis'),message('af','ALLFOURS')]);
 const plan=routing(body,false);assert.equal(plan.forward,false);assert.equal(plan.jarvis[0],body);
 assert.equal(parseWebhook(plan.jarvis[0]).text,'Hello Jarvis');
});
test('mixed payloads forward once, suppress only All Fours, and send bare STOP to both',()=>{
 const body=payload([message('hello','Hello Jarvis'),message('af','all fours HELP'),message('stop','STOP'),
  {id:'button',interactive:{button_reply:{id:'AF:JOIN code'}}}]);
 body.entry.push({changes:[{value:{statuses:[{id:'outgoing',status:'read'}],messages:[message('normal2','Weather please')]}}]});
 const plan=routing(body,true);assert.equal(plan.forward,true);
 assert.deepEqual(plan.jarvis.map(v=>parseWebhook(v).messageId),['hello','stop','normal2']);
 assert.equal(routing(payload([message('normal','Help me please')]),true).forward,false);
 assert.equal(routing({entry:[{changes:[{value:{statuses:[{id:'s'}]}}]}]},true).forward,true);
});
test('forwarding preserves bytes and signature and retries outages at most three times',async()=>{
 const raw=Buffer.from('{  "entry" : [] }\n'),signature=sign(raw);let count=0;
 const success=await forwardRaw('https://game.test/webhooks/whatsapp',raw,signature,{sleep:async()=>{},fetch:async(_url,init)=>{
  count++;assert.equal(init.body,raw);assert.equal(init.headers['X-Hub-Signature-256'],signature);assert.equal(init.redirect,'error');
  return new Response(null,{status:count<4?503:200});
 }});assert.equal(success,true);assert.equal(count,4);
 count=0;assert.equal(await forwardRaw('https://game.test/webhooks/whatsapp',raw,signature,{timeoutMs:1,sleep:async()=>{},fetch:async(_url,{signal})=>{
  count++;return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('timeout')),{once:true}));
 }}),false);assert.equal(count,4);
});
test('acknowledgment and ordinary Jarvis replies do not wait for a failing All Fours endpoint',async()=>{
 const body=payload([message('af','ALLFOURS'),message('normal','Hello Jarvis')]);const raw=Buffer.from(JSON.stringify(body));
 const tasks=[],seen=[],warnings=[];let acknowledged=false,release;
 const pending=new Promise(resolve=>{release=resolve});
 const handler=createWebhookHandler({getForwardUrl:()=> 'https://game.test/webhooks/whatsapp',parseWebhook,
  processIncoming:async msg=>seen.push(msg.text),schedule:fn=>tasks.push(fn),warn:text=>warnings.push(text),forward:()=>pending});
 handler({body,rawBody:raw,headers:{'x-hub-signature-256':sign(raw)}},{sendStatus(status){assert.equal(status,200);acknowledged=true}});
 assert.equal(acknowledged,true);assert.equal(seen.length,0);
 tasks.shift()();await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(seen,['Hello Jarvis']);
 tasks.shift()();release(false);await new Promise(resolve=>setImmediate(resolve));assert.equal(warnings.length,1);
 assert.doesNotMatch(warnings[0],/18685550001|fixture-secret|Hello Jarvis/);
});
test('the optional runner stays disabled without a secret and sends only an authenticated job request',async()=>{
 let callback,unreferenced=false;const calls=[];
 const interval=(fn,ms)=>{assert.equal(ms,30000);callback=fn;return {unref:()=>{unreferenced=true}}};
 assert.equal(startJobRunner({url:'https://game.test/webhooks/whatsapp',secret:'',interval}),null);
 startJobRunner({url:'https://game.test/webhooks/whatsapp',secret:'j'.repeat(40),interval,transport:async(url,init)=>{calls.push({url,init});return new Response(null,{status:202})}});
 assert.equal(unreferenced,true);await callback();assert.equal(calls.length,1);
 assert.equal(calls[0].url,'https://game.test/internal/whatsapp/jobs');assert.equal(calls[0].init.headers.Authorization,'Bearer '+'j'.repeat(40));
});
