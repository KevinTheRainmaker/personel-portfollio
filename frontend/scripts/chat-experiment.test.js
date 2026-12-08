const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const source=fs.readFileSync(require('node:path').join(__dirname,'../src/lib/chat-model-experiment.ts'),'utf8');
const exportsForTest={};vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:exportsForTest,require:()=>crypto,Buffer,Date,Number});
const token='a'.repeat(64),hash=crypto.createHash('sha256').update(token).digest('hex');
const select=exportsForTest.createExperimentSelector(hash,2000,['test/allowed']);
test('experiment token, allowlist and absolute expiry are all required',()=>{
 assert.equal(select('test/allowed',token,1000),'test/allowed');
 for(const [model,secret,now] of [['test/allowed','b'.repeat(64),1000],['test/other',token,1000],['test/allowed',token,2000],['test/allowed',token,3000],['test/allowed',token,NaN],['test/allowed',null,1000],['test/allowed','Bearer '+token,1000],[{},token,1000]])assert.equal(select(model,secret,now),null);
});
