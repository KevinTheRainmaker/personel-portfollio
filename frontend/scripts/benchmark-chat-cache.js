/* Sequential real API benchmark. No credentials or raw responses are saved. */
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const label=process.argv[2];
if(!['baseline','optimized','optimized-latency'].includes(label))throw new Error('Usage: node scripts/benchmark-chat-cache.js baseline|optimized|optimized-latency');
const sessionId=label!=='baseline'?crypto.randomUUID():undefined;
const base=process.env.CHAT_TEST_URL||'https://portfolio.kangbeen.my';
const scenarios=[{id:'greeting',message:'안녕!'},{id:'research',message:'고강빈의 MagToTheFuture 연구를 한 문장으로 설명해줘.'}];
const output=path.join(__dirname,'../../docs/measurements/chat-cache-'+label+'.json');
const result={label,base,measured_at:new Date().toISOString(),rounds:3,session_affinity:!!sessionId,provider_sort:label==='optimized-latency'?'latency':'default',method:'Sequential alternating fixed public questions; no forced cache purge; same model and generation settings. Optimized combines stable prefix order and anonymous conversation routing affinity; baseline had neither. Optimized-latency additionally prioritizes lower-latency providers; model and reasoning settings remain unchanged.',samples:[]};
fs.mkdirSync(path.dirname(output),{recursive:true});
async function measure(scenario,round){
 const t=performance.now();
 const response=await fetch(base+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:scenario.message,stream:true,...(sessionId?{sessionId}:{})}),signal:AbortSignal.timeout(65000)});
 const sample={scenario:scenario.id,round,http_status:response.status,headers_ms:Math.round(performance.now()-t),start_ms:null,first_text_ms:null,done_ms:null,deltas:0,error:null};
 if(!response.headers.get('content-type')?.includes('application/x-ndjson')){const data=await response.json().catch(()=>({}));sample.error=data.error_code||data.decision||'unexpected_response';return sample;}
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',completion=null;
 try{while(!completion&&!sample.error){const chunk=await reader.read();if(chunk.done)break;buffer+=decoder.decode(chunk.value,{stream:true});let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);if(!line.trim())continue;const event=JSON.parse(line);const elapsed=Math.round(performance.now()-t);if(event.type==='start')sample.start_ms=elapsed;if(event.type==='delta'){sample.first_text_ms??=elapsed;sample.deltas++;}if(event.type==='error')sample.error=event.error_code;if(event.type==='done'){sample.done_ms=elapsed;completion=event;}}}}finally{await reader.cancel();}
 if(completion){sample.model_used=completion.model_used;sample.context_revision=completion.context_revision;sample.metrics=completion.metrics??null;sample.answer_chars=completion.response.length;sample.answer_sha256=crypto.createHash('sha256').update(completion.response).digest('hex');sample.named_subject_present=scenario.id==='research'?completion.response.includes('MagToTheFuture'):null;}
 else sample.error??='no_completion';
 return sample;
}
(async()=>{
 for(let round=1;round<=3;round++)for(const scenario of scenarios){let sample;try{sample=await measure(scenario,round);}catch(e){sample={scenario:scenario.id,round,error:e.name==='TimeoutError'?'timeout':'request_failed'};}result.samples.push(sample);fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(sample));}
 console.log(JSON.stringify({label,samples:result.samples.length,failed:result.samples.filter(s=>s.error).length,output}));
 if(result.samples.some(s=>s.error))process.exitCode=1;
})().catch(()=>{console.error('benchmark_failed');process.exitCode=1;});
