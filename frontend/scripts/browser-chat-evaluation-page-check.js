/* Inspect the public report itself; no model requests. */
async function verifyEvaluationPage(page, baseUrl='http://127.0.0.1:3105') {
 const assert=(ok,msg)=>{if(!ok)throw new Error(msg)};
 const results=[],errors=[];const onError=e=>errors.push(e.message);page.on('pageerror',onError);
 try {
  for(const width of [1440,768,390,320]){
   await page.setViewportSize({width,height:900});await page.goto(baseUrl+'/chat/evaluation');
   await page.getByRole('heading',{level:1}).waitFor();
   const body=await page.locator('body').innerText();
   assert(body.includes('GPT-6 Luna'),'Selected model missing');
   assert(body.includes('MiniMax M4')&&body.includes('DeepSeek')&&body.includes('Haiku'),'Comparison incomplete');
   assert(!/[\uac00-\ud7af]/.test(body),'Report contains Korean text');
   assert(!body.includes('Who Holds the Pen'),'Excluded manuscript title entered report');
   assert(await page.getByRole('textbox',{name:'Message to digital twin'}).count()===0,'Report mounted chat');
   const sizes=await page.evaluate(()=>[document.documentElement,document.querySelector('main'),document.querySelector('article')].filter(Boolean).map(n=>({width:n.clientWidth,scroll:n.scrollWidth})));
   assert(sizes.every(s=>s.scroll<=s.width+1),'Horizontal clipping/overflow at '+width+': '+JSON.stringify(sizes));
   const headings=await page.locator('h2').count();assert(headings>=6,'Missing structured sections');
   assert((await page.locator('link[rel="canonical"]').getAttribute('href'))===baseUrl.replace('http://127.0.0.1:3105','https://portfolio.kangbeen.my')+'/chat/evaluation','Canonical mismatch');
   assert((await page.locator('meta[name="robots"]').getAttribute('content')).includes('noindex'),'Missing noindex');
   const toc=page.locator('a[href^="#"]');assert(await toc.count()>=5,'Missing table of contents');
   const last=toc.last(),target=await last.getAttribute('href');await last.click();
   await page.locator(target).waitFor();
   assert(await page.locator('main').evaluate(n=>n.scrollTop)>0,'Section navigation did not scroll');
   results.push({width,english:true,standalone:true,no_horizontal_overflow:true,structured_sections:headings,section_navigation:true,canonical_and_noindex:true});
  }
  assert(errors.length===0,errors.join('; '));return results;
 }finally{page.off('pageerror',onError);}
}
