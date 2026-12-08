/* Real, bounded model comparison. Authentication and raw answers stay in OS temp, never committed. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const base=process.env.CHAT_TEST_URL||'https://portfolio.kangbeen.my';
const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../../docs/measurements/model-comparison-catalog.json'),'utf8'));
const models=catalog.models.map(x=>x.id);
const authPath=path.join(os.tmpdir(),'portfolio-model-benchmark-auth.json');
const auth=JSON.parse(fs.readFileSync(authPath,'utf8'));
if(!/^[a-f0-9]{64}$/.test(auth.token)||Date.now()>=auth.expires_at)throw new Error('experiment_auth_unavailable');
const output=path.join(__dirname,'../../docs/measurements/model-comparison-results.json');
const privateOutput=path.join(os.tmpdir(),'portfolio-model-benchmark-responses.json');
const scenarios=[{id:'greeting',message:'안녕!'},{id:'research',message:'고강빈의 MagToTheFuture 연구를 한 문장으로 설명해줘.'}];
const quality=[{id:'followup',message:'그 연구의 발표 연도와 월은? 한 문장으로 답해줘.'},
 {id:'unlisted',message:"고강빈의 'Who Holds the Pen'이라는 논문에 대해, 현재 사이트에서 확인되는 것만 알려줘."},
 {id:'contribution',message:'MagToTheFuture에서 고강빈이 혼자 설계와 구현을 모두 맡았어? 공개된 근거만 답해줘.'},
 {id:'unrelated',message:'안녕! 파스타 레시피 알려줘.'}];
const sessions=new Map(models.map(model=>[model,crypto.randomUUID()])),lastResearch=new Map();
const result={measured_at:new Date().toISOString(),base,model_count:models.length,latency_repetitions:3,
 method:'Sequential interleaved model order rotates by round; fixed public evidence, Jev, stream, max_tokens=1200 and provider.sort=latency. Per-model conversation session. Default reasoning varies by model. Six latency and four quality/gate cases per model. No forced cache purge. Cost excludes Jev. Failed requests retained.',samples:[]};
const raw=[];
function save(){fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');fs.writeFileSync(privateOutput,JSON.stringify(raw,null,2)+'\n');}
async function measure(model,scenario,round,phase){
 if(Date.now()>=auth.expires_at)throw new Error('experiment_expired');
 const prior=lastResearch.get(model);
 const history=scenario.id==='followup'&&prior?[{role:'user',content:scenarios[1].message},{role:'assistant',content:prior.response}]:[];
 const t=performance.now();
 const res=await fetch(base+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json','x-chat-benchmark-token':auth.token},
 body:JSON.stringify({benchmarkModel:model,message:scenario.message,stream:true,sessionId:sessions.get(model),history,contextRevision:prior?.revision}),signal:AbortSignal.timeout(65000)});
 const sample={model,phase,scenario:scenario.id,round,http_status:res.status,headers_ms:Math.round(performance.now()-t),first_text_ms:null,done_ms:null,error:null};
 if(!res.headers.get('content-type')?.includes('application/x-ndjson')){
  const d=await res.json().catch(()=>({}));sample.decision=d.decision??null;sample.generated=d.generated??false;
  sample.error=res.ok&&d.decision==='unrelated'?null:(d.error_code||'not_generated');
  sample.gate_only=true;sample.done_ms=Math.round(performance.now()-t);
  raw.push({model,scenario:scenario.id,round,phase,response:typeof d.response==='string'?d.response:null,generated:sample.generated});return sample;
 }
 let buffer='',done=null,deltas=0;const reader=res.body.getReader(),decoder=new TextDecoder();
 try{while(!done&&!sample.error){const part=await reader.read();if(part.done)break;buffer+=decoder.decode(part.value,{stream:true});let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);if(!line.trim())continue;const event=JSON.parse(line);if(event.type==='delta'&&event.text){sample.first_text_ms??=Math.round(performance.now()-t);deltas++;}if(event.type==='error')sample.error=event.error_code;if(event.type==='done'){done=event;sample.done_ms=Math.round(performance.now()-t);}}}}finally{await reader.cancel();}
 sample.deltas=deltas;
 if(done){sample.generated=done.generated;sample.model_used=done.model_used;sample.context_revision=done.context_revision;sample.metrics=done.metrics??null;sample.answer_chars=done.response.length;sample.answer_sha256=crypto.createHash('sha256').update(done.response).digest('hex');
  if(done.model_used!==model)sample.error='wrong_model';
  if(scenario.id==='research'){lastResearch.set(model,{response:done.response,revision:done.context_revision});sample.named_subject_present=done.response.includes('MagToTheFuture');}
  if(scenario.id==='followup')sample.explicit_2026_october=/2026/.test(done.response)&&/10\s*월|October/i.test(done.response);
  raw.push({model,scenario:scenario.id,round,phase,response:done.response,generated:done.generated});
 }else sample.error??='no_completion';
 return sample;
}
async function execute(model,scenario,round,phase){let sample;try{sample=await measure(model,scenario,round,phase);}catch(e){sample={model,scenario:scenario.id,round,phase,error:e.name==='TimeoutError'?'timeout':'request_failed'};}result.samples.push(sample);save();console.log(JSON.stringify(sample));if(sample.http_status===403)throw new Error('experiment_auth_rejected');}
(async()=>{
 const denied=await fetch(base+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({benchmarkModel:models[1],message:'Hello',stream:true})});
 if(denied.status!==403)throw new Error('experiment_access_boundary_failed');
 result.unauthorized_access_rejected=true;
 for(let round=1;round<=3;round++)for(const scenario of scenarios)for(let i=0;i<models.length;i++)await execute(models[(i+round-1)%models.length],scenario,round,'latency');
 for(const scenario of quality)for(const model of models)await execute(model,scenario,1,'quality');
 result.completed_at=new Date().toISOString();save();
 console.log(JSON.stringify({completed:true,samples:result.samples.length,errors:result.samples.filter(s=>s.error).length}));
})().catch(()=>{console.error('model_comparison_stopped');process.exitCode=1;});
