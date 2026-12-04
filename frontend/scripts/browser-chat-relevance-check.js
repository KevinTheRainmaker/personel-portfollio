/* Mocked UI contract only; live Jev classification is verified separately. */
async function verifyRelevanceUI(page, baseUrl = 'http://127.0.0.1:3105') {
  const results = [];
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  for (const width of [1440, 390]) {
    await page.setViewportSize({width,height:900});
    await page.goto(baseUrl); await page.evaluate(() => sessionStorage.clear()); await page.reload();
    await page.waitForLoadState('networkidle');
    if (width === 390) await page.getByRole('button',{name:'Open chat',exact:true}).click();
    const input=page.getByRole('textbox',{name:'Message to digital twin'}).filter({visible:true});
    const send=page.getByRole('button',{name:'Send',exact:true}).filter({visible:true});
    const payloads=[];
    await page.route('**/api/chat',async route=>{
      const body=route.request().postDataJSON(); payloads.push(body);
      await new Promise(resolve=>setTimeout(resolve,100));
      const n=payloads.length;
      await route.fulfill({json:{
        response:n===1?'고강빈의 포트폴리오에 관한 질문만 답변할 수 있습니다.':n===2?'현재 질문의 관련성을 확인할 수 없어 답변을 생성하지 않았습니다.':'PUBLIC_PORTFOLIO_ANSWER',
        generated:n===3,decision:n===1?'unrelated':n===2?'unavailable':'related',context_revision:body.contextRevision,
      }});
    });
    try {
      const steps=[['오늘 날씨','고강빈의 포트폴리오에 관한 질문만 답변할 수 있습니다.'],['연구 분야는?','현재 질문의 관련성을 확인할 수 없어 답변을 생성하지 않았습니다.'],['공개된 연구를 알려줘','PUBLIC_PORTFOLIO_ANSWER']];
      for (const [question,response] of steps) {
        await input.fill(question); await send.click();
        await page.getByText(response,{exact:true}).filter({visible:true}).waitFor();
        assert(await input.isEnabled(),'Input remains disabled after response');
      }
      assert(payloads.length===3,'Unexpected request count');
      assert(payloads[2].history.some(m=>m.content==='연구 분야는?'),'Conversation omitted after refusal');
      assert(await input.isVisible(),'Input disappeared');
      results.push({width,refusal:true,unavailable:true,subsequent_related:true,history:true});
    } finally {await page.unroute('**/api/chat');}
  }
  return results;
};
