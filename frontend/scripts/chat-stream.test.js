const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const test = require('node:test');
const encoder = new TextEncoder();
const revision = 'current-public-revision';
const model = '~moonshotai/kimi-pro-latest';
const messages = [{role:'system',content:'PUBLIC_CONTEXT'},{role:'user',content:'Explain this research'}];
const chunk = (content, finish_reason=null) => ({choices:[{index:0,delta:{content},finish_reason}]});
const sse = data => `data: ${typeof data==='string'?data:JSON.stringify(data)}\n\n`;
const success = text => sse(chunk(text)) + sse(chunk('', 'stop')) + sse('[DONE]');

function harness(options={}) {
  const calls=[],timers=[],cleared=[],completions=[];
  let upstream, cancelled=false;
  const body=new ReadableStream({start(controller){upstream=controller;},cancel(){cancelled=true;}});
  const fetch=async(url,init)=>{
    calls.push({url,init,payload:JSON.parse(init.body)});
    if(options.reactToAbort)init.signal.addEventListener('abort',()=>{
      try{upstream.error(new Error('SENSITIVE_ABORT_DETAILS'));}catch{}
    },{once:true});
    if(options.fetchError)throw options.fetchError;
    if(options.httpStatus)return new Response('SENSITIVE_UPSTREAM_BODY synthetic-key',{status:options.httpStatus});
    return new Response(body,{headers:{'Content-Type':'text/event-stream'}});
  };
  const source=fs.readFileSync(path.join(__dirname,'../src/lib/chat-stream.ts'),'utf8');
  const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const clock=options.now ? {now:options.now} : Date;
  const metricsSource=fs.readFileSync(path.join(__dirname,'../src/lib/chat-metrics.ts'),'utf8');
  const metricsOutput=ts.transpileModule(metricsSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const metricsExports={};
  vm.runInNewContext(metricsOutput,{exports:metricsExports,Date:clock});
  const exports={};
  vm.runInNewContext(output,{
    exports,require:name=>{assert.equal(name,'./chat-metrics');return metricsExports;},fetch,
    Response,ReadableStream,TextEncoder,TextDecoder,AbortController,AbortSignal,DOMException,
    URL,JSON,Date:clock,Number,Uint8Array,console,
    setTimeout:options.fakeTimers?(callback,ms)=>{const id=timers.length+1;timers.push({id,callback,ms});return id;}:setTimeout,
    clearTimeout:options.fakeTimers?id=>cleared.push(id):clearTimeout,
  });
  const config={apiKey:'synthetic-key',model,contextRevision:revision,signal:options.signal,sessionId:options.sessionId,
    validateLinks:options.validateLinks||((text)=>text),onComplete:(value,metrics)=>completions.push({value,metrics})};
  return {calls,timers,cleared,completions,body,
    open:()=>exports.createChatStream(messages,config),
    send:text=>upstream.enqueue(typeof text==='string'?encoder.encode(text):text),
    close:()=>upstream.close(),fail:error=>upstream.error(error),
    get cancelled(){return cancelled;},
  };
}
async function events(response){
  const text=await response.text();
  return text.trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));
}
async function run(input,options={}){
  const h=harness(options);
  const pending=Promise.resolve(h.open());
  h.send(input);h.close();
  const response=await pending;
  return {h,response,items:await events(response)};
}
function assertInterrupted(items){
  assert.equal(items.filter(item=>item.type==='done').length,0);
  const errors=items.filter(item=>item.type==='error');
  assert.equal(errors.length,1);
  assert.equal(errors[0].error_code,'chat_stream_interrupted');
  assert.doesNotMatch(JSON.stringify(items),/SENSITIVE_|synthetic-key/);
}

test('stream transport requests only content streaming and returns sanitized final NDJSON',async()=>{
  const {h,response,items}=await run(success('Hello [bad](https://invalid.example)'),{
    validateLinks:text=>text.replace('[bad](https://invalid.example)','bad'),
  });
  assert.equal(h.calls.length,1);
  assert.equal(h.calls[0].url,'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(h.calls[0].payload.stream,true);
  assert.equal(h.calls[0].payload.model,model);
  assert.deepEqual(h.calls[0].payload.messages,messages);
  assert.equal(h.calls[0].init.headers.Authorization,'Bearer synthetic-key');
  assert.match(response.headers.get('content-type'),/ndjson/);
  assert.equal(items[0].type,'start');
  assert.equal(items[0].context_revision,revision);
  const done=items.at(-1);
  assert.equal(done.type,'done');
  assert.equal(done.response,'Hello bad');
  assert.equal(done.decision,'related');
  assert.equal(done.generated,true);
  assert.equal(done.model_used,model);
  assert.equal(done.context_revision,revision);
});

test('UTF-8, SSE framing, CRLF, comments and multiline data survive one-byte network chunks',async()=>{
  const h=harness();
  const pending=Promise.resolve(h.open());
  const wire=': keepalive\r\n\r\n' +
    'data: {"choices":\r\ndata: [{"delta":{"content":"안녕 👋"},"finish_reason":null}]}\r\n\r\n' +
    sse(chunk('', 'stop')).replaceAll('\n','\r\n')+sse('[DONE]').replaceAll('\n','\r\n');
  for(const byte of encoder.encode(wire))h.send(new Uint8Array([byte]));
  h.close();
  const items=await events(await pending);
  assert.equal(items.filter(item=>item.type==='delta').map(item=>item.text).join(''),'안녕 👋');
  assert.equal(items.at(-1).response,'안녕 👋');
});

test('delta is readable before upstream completion and later tokens remain incremental',async()=>{
  const h=harness();
  const response=await h.open();
  const reader=response.body.getReader();
  const decoder=new TextDecoder();
  let buffer='';
  async function next(){
    while(!buffer.includes('\n')){const result=await reader.read();assert.equal(result.done,false);buffer+=decoder.decode(result.value,{stream:true});}
    const end=buffer.indexOf('\n');const line=buffer.slice(0,end);buffer=buffer.slice(end+1);return JSON.parse(line);
  }
  assert.equal((await next()).type,'start');
  h.send(sse(chunk('First ')));
  assert.deepEqual(await next(),{type:'delta',text:'First '});
  h.send(sse(chunk('second')));
  assert.deepEqual(await next(),{type:'delta',text:'second'});
  h.send(sse(chunk('', 'stop'))+sse('[DONE]'));h.close();
  const done=await next();assert.equal(done.type,'done');assert.equal(done.response,'First second');
  await reader.cancel();
});

test('usage chunks and reasoning fields do not leak private reasoning into the answer',async()=>{
  const wire=sse({choices:[{delta:{reasoning:'SENSITIVE_REASONING',reasoning_details:[{text:'SENSITIVE_CHAIN'}]},finish_reason:null}]})+
    sse({choices:[],usage:{prompt_tokens:20,completion_tokens:10}})+success('Public answer');
  const {items}=await run(wire);
  assert.equal(items.at(-1).response,'Public answer');
  assert.doesNotMatch(JSON.stringify(items),/SENSITIVE_/);
});

test('EOF, missing finish marker, length truncation, invalid JSON and provider errors never emit done',async()=>{
  for(const wire of [
    sse(chunk('Partial')),sse(chunk('Partial'))+sse('[DONE]'),
    sse(chunk('Partial','stop')),sse(chunk('Partial','length'))+sse('[DONE]'),
    sse('{not-json SENSITIVE_RAW_JSON}'),
    sse({error:{message:'SENSITIVE_PROVIDER_FAILURE synthetic-key',code:429}}),
  ])assertInterrupted((await run(wire)).items);
});

test('empty successful streams cannot save empty answers',async()=>{
  assertInterrupted((await run(sse(chunk('','stop'))+sse('[DONE]'))).items);
});

test('maximum answer size is bounded and excess content cannot become a completed answer',async()=>{
  const {items}=await run(success('x'.repeat(64001)));
  assertInterrupted(items);
  assert.ok(items.filter(item=>item.type==='delta').reduce((sum,item)=>sum+item.text.length,0)<=64000);
});

test('request cancellation and downstream reader cancellation abort the upstream fetch',async()=>{
  const request=new AbortController();
  const h=harness({signal:request.signal});
  const response=await h.open();
  request.abort();
  assert.equal(h.calls[0].init.signal.aborted,true);
  await response.body.cancel();
  const second=harness();
  const next=await second.open();
  await next.body.cancel();
  assert.equal(second.calls[0].init.signal.aborted,true);
});

test('upstream read failure uses a fixed error instead of raw exception text',async()=>{
  const h=harness();const response=await h.open();
  h.fail(new Error('SENSITIVE_STREAM_EXCEPTION synthetic-key'));
  assertInterrupted(await events(response));
});


test('exactly 64000 answer characters complete without truncating content',async()=>{
  const {items}=await run(success('x'.repeat(64000)));
  assert.equal(items.at(-1).type,'done');
  assert.equal(items.at(-1).response.length,64000);
});

test('40-second deadline aborts a stalled upstream and emits only fixed interruption',async()=>{
  const h=harness({fakeTimers:true,reactToAbort:true});
  const response=await h.open();
  await new Promise(setImmediate);
  assert.equal(h.timers.length,1);
  assert.equal(h.timers[0].ms,40000);
  h.timers[0].callback();
  assertInterrupted(await events(response));
  assert.equal(h.calls[0].init.signal.aborted,true);
  assert.ok(h.cleared.includes(h.timers[0].id));
});

test('already-aborted requests never contact the provider',async()=>{
  const controller=new AbortController();controller.abort();
  const h=harness({signal:controller.signal,fakeTimers:true});
  assertInterrupted(await events(await h.open()));
  assert.equal(h.calls.length,0);
  assert.ok(h.cleared.includes(h.timers[0].id));
});

test('HTTP failures and failed initial connections never leak provider bodies or credentials',async()=>{
  for(const options of [{httpStatus:401},{httpStatus:429},{httpStatus:503},{fetchError:new Error('SENSITIVE_FETCH_ERROR synthetic-key')}]){
    const h=harness(options);
    assertInterrupted(await events(await h.open()));
    assert.equal(h.calls.length,1);
  }
});

test('oversized frames, invalid UTF-8 and non-string deltas fail closed',async()=>{
  for(const input of ['data: '+ 'x'.repeat(262145),new Uint8Array([0xff,0xfe]),sse({choices:[{delta:{content:{secret:'SENSITIVE_DELTA'}}}]})]){
    const h=harness();const response=await h.open();h.send(input);h.close();
    assertInterrupted(await events(response));
  }
});


test('final usage-only snapshot after stop is measured once and delivered to callback without changing generation payload',async()=>{
  const wire=sse({provider:'Google Vertex',model:'vendor/model-v1',usage:{prompt_tokens:10,completion_tokens:1},choices:[]})+
    sse(chunk('Public answer'))+sse(chunk('','stop'))+
    sse({choices:[],usage:{prompt_tokens:250,completion_tokens:25,
      prompt_tokens_details:{cached_tokens:200,cache_write_tokens:0},completion_tokens_details:{reasoning_tokens:4}}})+sse('[DONE]');
  const {h,items}=await run(wire,{now:()=>1000});
  const done=items.at(-1);
  const expected={prompt_tokens:250,completion_tokens:25,cached_tokens:200,cache_write_tokens:0,
    reasoning_tokens:4,cost_usd:null,provider:'Google Vertex',model:'vendor/model-v1',first_content_ms:0,total_ms:0};
  assert.deepEqual(done.metrics,expected);
  assert.equal(h.completions.length,1);
  assert.deepEqual(JSON.parse(JSON.stringify(h.completions[0])),{value:'Public answer',metrics:expected});
  assert.deepEqual(h.calls[0].payload,{model,messages,max_tokens:1200,provider:{sort:'latency'},stream:true});
});

test('first content timing excludes reasoning and remains fixed across later deltas',async()=>{
  let now=1000;
  const h=harness({now:()=>now});
  const response=await h.open();
  h.send(sse({choices:[{delta:{reasoning:'SENSITIVE_REASONING'},finish_reason:null}]}));
  await new Promise(setImmediate);
  now=1120;h.send(sse(chunk('First')));
  await new Promise(setImmediate);
  now=1400;h.send(sse(chunk(' second')));
  await new Promise(setImmediate);
  now=1900;h.send(sse(chunk('','stop'))+sse('[DONE]'));h.close();
  const items=await events(response);
  assert.equal(items.at(-1).metrics.first_content_ms,120);
  assert.equal(items.at(-1).metrics.total_ms,900);
  assert.equal(items.at(-1).metrics.prompt_tokens,null);
  assert.doesNotMatch(JSON.stringify(items),/SENSITIVE_/);
});

test('unsafe identity and unused raw fields never enter stream metrics',async()=>{
  const wire=sse({provider:'SENSITIVE_PROVIDER\nAuthorization: Bearer key',model:'https://SENSITIVE_MODEL.invalid',
    id:'SENSITIVE_GENERATION_ID',usage:{prompt_tokens:'10',completion_tokens:-1,raw:'SENSITIVE_USAGE'},
    choices:[{delta:{content:'Public answer'},finish_reason:'stop'}]})+sse('[DONE]');
  const {items}=await run(wire);
  const metrics=items.at(-1).metrics;
  assert.equal(metrics.provider,null);assert.equal(metrics.model,null);
  assert.equal(metrics.prompt_tokens,null);assert.equal(metrics.completion_tokens,null);
  assert.doesNotMatch(JSON.stringify(items),/SENSITIVE_|Authorization|Bearer/);
});


test('stream forwards optional conversation routing affinity without changing model or token settings',async()=>{
  const {h}=await run(success('Hello'),{sessionId:'portfolio-test-random-session'});
  assert.equal(h.calls[0].payload.session_id,'portfolio-test-random-session');
  assert.deepEqual(h.calls[0].payload.provider,{sort:'latency'});
  assert.equal(h.calls[0].payload.max_tokens,1200);
  assert.equal(h.calls[0].payload.model,model);
  const fallback=await run(success('Hello'));
  assert.equal(Object.hasOwn(fallback.h.calls[0].payload,'session_id'),false);
});
