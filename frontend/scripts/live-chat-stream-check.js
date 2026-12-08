/* Calls the deployed model. Use deliberately; this is not a mocked test. */
(async()=>{
  const assert=(ok,message)=>{if(!ok)throw new Error(message)};
  const base=process.env.CHAT_TEST_URL||'https://portfolio.kangbeen.my';
  const started=Date.now();
  const response=await fetch(base+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'고강빈의 MagToTheFuture 연구를 세 문장으로 설명해줘.',stream:true}),signal:AbortSignal.timeout(65000)});
  assert(response.ok,'HTTP '+response.status);
  assert(response.headers.get('content-type')?.includes('application/x-ndjson'),'Expected streaming response');
  const reader=response.body.getReader(), decoder=new TextDecoder();
  let buffer='',draft='',firstTextMs=null,completed=null,deltas=0,startEvent=false;
  try {
    while(true){
      const {done,value}=await reader.read();if(done)break;
      buffer+=decoder.decode(value,{stream:true});
      let i;
      while((i=buffer.indexOf('\n'))>=0){
        const line=buffer.slice(0,i);buffer=buffer.slice(i+1);if(!line.trim())continue;
        const event=JSON.parse(line);
        if(event.type==='start')startEvent=true;
        if(event.type==='error')throw new Error('Stream error: '+event.error_code);
        if(event.type==='delta'){assert(!completed,'Delta after completion');deltas++;draft+=event.text;firstTextMs??=Date.now()-started;}
        if(event.type==='done'){
          assert(!completed,'Duplicate completion');completed={...event,total_ms:Date.now()-started};
        }
      }
    }
  }finally{await reader.cancel();}
  assert(startEvent&&completed&&deltas>1&&draft.length>0,'Missing incremental output or completion');
  assert(firstTextMs<completed.total_ms,'First text was not delivered before completion');
  assert(completed.model_used==='openai/gpt-6-luna','Unexpected model');
  console.log(JSON.stringify({test:'live_incremental_answer',first_text_ms:firstTextMs,total_ms:completed.total_ms,deltas,model_used:completed.model_used,actual_model:completed.metrics?.model??null,provider:completed.metrics?.provider??null,response:completed.response}));
  const denied=await fetch(base+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'오늘 파스타 레시피 알려줘',stream:true,contextRevision:completed.context_revision})});
  const refusal=await denied.json();assert(refusal.decision==='unrelated'&&refusal.generated===false&&refusal.model_used===null,'Refusal triggered generation');
  console.log(JSON.stringify({test:'stream_requested_unrelated_json_refusal',pass:true}));
})().catch(error=>{console.error(error.message);process.exitCode=1;});
