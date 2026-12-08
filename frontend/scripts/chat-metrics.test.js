const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const test=require('node:test');
const source=fs.readFileSync(path.join(__dirname,'../src/lib/chat-metrics.ts'),'utf8');
const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exportsForTest={};
vm.runInNewContext(output,{exports:exportsForTest});
const {createChatMetrics}=exportsForTest;
const plain=value=>JSON.parse(JSON.stringify(value));
const tokenKeys=['prompt_tokens','completion_tokens','cached_tokens','cache_write_tokens','reasoning_tokens'];
function usage(value){return {prompt_tokens:value,completion_tokens:value,prompt_tokens_details:{cached_tokens:value,cache_write_tokens:value},completion_tokens_details:{reasoning_tokens:value}};}

test('absent usage is unknown, not zero, and no provider is inferred from requested model',()=>{
  const collector=createChatMetrics(1000);
  assert.deepEqual(plain(collector.snapshot(1100)),{
    prompt_tokens:null,completion_tokens:null,cached_tokens:null,cache_write_tokens:null,reasoning_tokens:null,cost_usd:null,
    provider:null,model:null,first_content_ms:null,total_ms:100,
  });
});

test('safe zero and positive token counts retain exact values',()=>{
  for(const value of [0,1,456,Number.MAX_SAFE_INTEGER]){
    const collector=createChatMetrics(0);collector.observeFrame({usage:usage(value)});
    for(const key of tokenKeys)assert.equal(collector.snapshot(0)[key],value);
  }
});

test('missing, negative, nonfinite, fractional, unsafe and coerced token counts remain null',()=>{
  for(const value of [undefined,null,NaN,Infinity,-Infinity,-1,0.5,Number.MAX_SAFE_INTEGER+1,'0','15',true,[],{}, {valueOf:()=>1}]){
    const collector=createChatMetrics(0);collector.observeFrame({usage:usage(value)});
    for(const key of tokenKeys)assert.equal(collector.snapshot(0)[key],null);
  }
});

test('latest usage snapshot replaces rather than adds to earlier counters; missing fields do not inherit old values',()=>{
  const collector=createChatMetrics(0);
  collector.observeFrame({usage:usage(100)});
  collector.observeFrame({choices:[]});
  assert.equal(collector.snapshot(1).cached_tokens,100);
  collector.observeFrame({usage:{prompt_tokens:20,completion_tokens:5}});
  assert.deepEqual(tokenKeys.map(key=>collector.snapshot(2)[key]),[20,5,null,null,null]);
  collector.observeFrame({usage:null});
  for(const key of tokenKeys)assert.equal(collector.snapshot(3)[key],null);
});

test('bounded ASCII metadata identifiers allow expected provider and model values only',()=>{
  for(const provider of ['Google Vertex','Amazon Bedrock','DeepInfra','OpenAI']){
    const collector=createChatMetrics(0);collector.observeFrame({provider,model:'moonshotai/kimi-k2:free'});
    assert.equal(collector.snapshot(1).provider,provider);assert.equal(collector.snapshot(1).model,'moonshotai/kimi-k2:free');
  }
  const collector=createChatMetrics(0);collector.observeFrame({model:'~moonshotai/kimi-pro-latest'});
  assert.equal(collector.snapshot(1).model,'~moonshotai/kimi-pro-latest');
  for(const value of ['',null,12,{},'x'.repeat(129),' Provider','Provider ','<script>x</script>','Name\nAuthorization: secret','https://example.test','Bearer secret','sk-secret','gen-abc','비공개']){
    collector.observeFrame({provider:value,model:value});
    assert.equal(collector.snapshot(1).provider,null,String(value));assert.equal(collector.snapshot(1).model,null,String(value));
  }
});

test('identity fields persist when absent but explicitly invalid new values are not retained',()=>{
  const collector=createChatMetrics(0);collector.observeFrame({provider:'Provider A',model:'vendor/v1'});
  collector.observeFrame({usage:usage(3)});
  assert.equal(collector.snapshot(1).provider,'Provider A');
  collector.observeFrame({provider:null,model:'vendor/v2'});
  assert.equal(collector.snapshot(2).provider,null);assert.equal(collector.snapshot(2).model,'vendor/v2');
});

test('first content is sampled once and backward wall-clock movements are unknown rather than negative or fabricated',()=>{
  const collector=createChatMetrics(1000);collector.markContent(1120);collector.markContent(1400);
  assert.equal(collector.snapshot(1900).first_content_ms,120);assert.equal(collector.snapshot(1900).total_ms,900);
  assert.equal(collector.snapshot(900).total_ms,null);assert.equal(collector.snapshot(1050).total_ms,null);
  const backward=createChatMetrics(1000);backward.markContent(900);backward.markContent(1200);
  assert.equal(backward.snapshot(1500).first_content_ms,null);
});

test('unrecognized fields and raw reasoning never appear in metrics snapshots',()=>{
  const collector=createChatMetrics(0);
  collector.observeFrame({id:'SENSITIVE_ID',error:{message:'SENSITIVE_ERROR'},choices:[{delta:{reasoning:'SENSITIVE_REASONING'}}],usage:{...usage(2),raw:'SENSITIVE_RAW'}});
  assert.doesNotMatch(JSON.stringify(collector.snapshot(1)),/SENSITIVE_/);
  for(const value of [null,undefined,[],1,'raw'])collector.observeFrame(value);
  assert.equal(collector.snapshot(1).prompt_tokens,2);
});

test('cost preserves actual zero and finite fractional USD amounts without token-count rounding',()=>{
  for(const value of [0,0.000001,0.012345,1,1234.56,Number.MAX_VALUE]){
    const collector=createChatMetrics(0);collector.observeFrame({usage:{cost:value}});
    assert.equal(collector.snapshot(1).cost_usd,value);
    for(const key of tokenKeys)assert.equal(collector.snapshot(1)[key],null);
  }
});

test('absent, nonnumeric, negative and nonfinite costs remain unknown without coercion or raw data',()=>{
  for(const value of [undefined,null,NaN,Infinity,-Infinity,-0.001,-1,'0','0.012','SENSITIVE_COST',true,[],{}, {valueOf:()=>0.5}]){
    const collector=createChatMetrics(0);collector.observeFrame({usage:{cost:value}});
    assert.equal(collector.snapshot(1).cost_usd,null);
    assert.doesNotMatch(JSON.stringify(collector.snapshot(1)),/SENSITIVE_COST/);
  }
});

test('cost follows cumulative usage snapshots, retaining only the latest value and never summing frames',()=>{
  const collector=createChatMetrics(0);
  collector.observeFrame({usage:{cost:0.01}});
  collector.observeFrame({choices:[]});
  assert.equal(collector.snapshot(1).cost_usd,0.01);
  collector.observeFrame({usage:{cost:0.025}});
  assert.equal(collector.snapshot(2).cost_usd,0.025);
  collector.observeFrame({usage:{prompt_tokens:20}});
  assert.equal(collector.snapshot(3).cost_usd,null);
  collector.observeFrame({usage:{cost:0}});
  assert.equal(collector.snapshot(4).cost_usd,0);
  collector.observeFrame({usage:null});
  assert.equal(collector.snapshot(5).cost_usd,null);
});
