const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const test = require('node:test');
const exportsForTest = {};
vm.runInNewContext(ts.transpileModule(
  fs.readFileSync(path.join(__dirname, '../src/lib/chat-response-stream.ts'), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText, { exports: exportsForTest, TextDecoder });
const { readChatResponse } = exportsForTest;
const start = { type: 'start', context_revision: 'revision' };
const done = { type: 'done', response: '최종 응답 😀', context_revision: 'revision', decision: 'related', generated: true, model_used: 'fixture' };
const encode = events => new TextEncoder().encode(events.map(event => typeof event === 'string' ? event : JSON.stringify(event)).join('\n'));
function response(chunks) {
  return new Response(new ReadableStream({ start(controller) {
    for (const chunk of chunks) controller.enqueue(chunk);
    controller.close();
  } }), { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8' } });
}
test('split UTF-8 and every line boundary preserve preview; only done supplies final answer', async () => {
  const bytes = encode([start, { type: 'delta', text: '초안 😀 [link](/cv)' }, done]);
  for (let split = 1; split < bytes.length; split++) {
    const drafts = [];
    const result = await readChatResponse(response([bytes.slice(0, split), bytes.slice(split)]), text => drafts.push(text));
    assert.equal(drafts.join(''), '초안 😀 [link](/cv)');
    assert.equal(result.response, done.response);
    assert.equal(result.context_revision, 'revision');
  }
});
test('byte-sized chunks and CRLF plus empty lines work', async () => {
  const bytes = new TextEncoder().encode('\r\n' + [start, { type: 'delta', text: '한글' }, done].map(JSON.stringify).join('\r\n') + '\r\n');
  const drafts = [];
  assert.equal((await readChatResponse(response([...bytes].map(byte => Uint8Array.of(byte))), text => drafts.push(text))).response, done.response);
  assert.equal(drafts.join(''), '한글');
});
test('legacy JSON and refusal/unavailable JSON stay supported', async () => {
  for (const decision of ['related', 'unrelated', 'unavailable']) {
    const result = await readChatResponse(Response.json({ response: 'JSON reply', decision }), () => assert.fail('JSON emitted delta'));
    assert.equal(result.response, 'JSON reply');
  }
});
test('bad JSON, truncated completion, explicit errors and invalid event ordering reject drafts', async () => {
  const invalid = [
    [start, '{bad JSON'],
    [start, { type: 'delta', text: 'partial' }],
    [start, { type: 'delta', text: 'partial' }, { type: 'error', error_code: 'generation_failed' }],
    [{ type: 'delta', text: 'before start' }, done],
    [start, start, done],
    [start, { type: 'delta', text: 42 }, done],
    [start, { ...done, context_revision: 'different' }],
    [start, { ...done, generated: false }],
    [start, { type: 'unknown' }, done],
    [start, { ...done, response: '' }],
    [],
  ];
  for (const events of invalid) await assert.rejects(readChatResponse(response([encode(events)]), () => {}));
});
test('malformed UTF-8 is rejected rather than corrupted', async () => {
  await assert.rejects(readChatResponse(response([Uint8Array.of(255)]), () => {}));
});
test('abort cancels stalled reader and never accepts a late result', async () => {
  const controller = new AbortController();
  let cancelled = false;
  const stream = new ReadableStream({ start(c) { c.enqueue(encode([start]) ); }, cancel() { cancelled = true; } });
  const pending = readChatResponse(new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson' } }), () => {}, controller.signal);
  controller.abort();
  await assert.rejects(pending);
  assert.equal(cancelled, true);
});
test('non-OK and malformed JSON response reject', async () => {
  await assert.rejects(readChatResponse(new Response('unavailable', { status: 503 }), () => {}));
  await assert.rejects(readChatResponse(Response.json({ response: null }), () => {}));
});

