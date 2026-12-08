const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const exported = {};
vm.runInNewContext(ts.transpileModule(
  fs.readFileSync(path.join(__dirname, '../src/lib/chat-session.ts'), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText, { exports: exported, crypto: { randomUUID } });
const { resolveChatSession, CHAT_ROUTING_SESSION_PREFIX: prefix } = exported;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
function storage(seed = {}) {
  const values = new Map(Object.entries(seed));
  return {
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
    values,
  };
}
test('new conversations receive random v4 UUIDs and reload preserves the ID', () => {
  const saved = storage();
  const id = resolveChatSession(saved, 'revision');
  assert.match(id, uuid);
  assert.equal(saved.getItem(prefix + 'revision'), id);
  assert.equal(resolveChatSession(saved, 'revision', { randomUUID: () => assert.fail('Reload generated a new ID') }), id);
  assert.notEqual(resolveChatSession(storage(), 'revision'), id, 'Independent conversations share an ID');
});
test('reset rotates the ID and reload adopts the replacement', () => {
  const saved = storage();
  const first = resolveChatSession(saved, 'revision');
  const second = resolveChatSession(saved, 'revision', { reset: true });
  assert.notEqual(second, first);
  assert.match(second, uuid);
  assert.equal(resolveChatSession(saved, 'revision'), second);
});
test('revision change removes only stale routing keys and creates a fresh session', () => {
  const saved = storage({ unrelated: 'keep', 'chat-messages:old': 'history-managed-elsewhere' });
  const first = resolveChatSession(saved, 'old');
  saved.setItem(prefix + 'older', randomUUID());
  const second = resolveChatSession(saved, 'new');
  assert.notEqual(second, first);
  assert.equal(saved.getItem(prefix + 'old'), null);
  assert.equal(saved.getItem(prefix + 'older'), null);
  assert.equal(saved.getItem('unrelated'), 'keep');
  assert.equal(saved.getItem('chat-messages:old'), 'history-managed-elsewhere');
  assert.deepEqual([...saved.values.keys()].filter(key => key.startsWith(prefix)), [prefix + 'new']);
});
test('malformed, personal, serialized and non-v4 storage values are replaced', () => {
  for (const invalid of ['', 'someone@example.com', 'question contents', JSON.stringify({ id: randomUUID() }),
    '00000000-0000-0000-0000-000000000000', '550e8400-e29b-11d4-a716-446655440000', 'not-a-uuid']) {
    const saved = storage({ [prefix + 'revision']: invalid });
    const id = resolveChatSession(saved, 'revision');
    assert.match(id, uuid);
    assert.notEqual(id, invalid);
    assert.equal(saved.getItem(prefix + 'revision'), id);
  }
});
test('storage absent or blocked keeps a random in-memory fallback without throwing', () => {
  assert.match(resolveChatSession(undefined, 'revision'), uuid);
  for (const method of ['key', 'getItem', 'removeItem', 'setItem']) {
    const saved = storage({ [prefix + 'old']: randomUUID() });
    saved[method] = () => { throw new Error('Storage denied'); };
    assert.match(resolveChatSession(saved, 'revision'), uuid);
  }
  assert.match(resolveChatSession({ get length() { throw new Error('Storage denied'); } }, 'revision'), uuid);
});
test('UUID generation failure omits the ID and reset does not retain a stale stored ID', () => {
  for (const generator of [() => { throw new Error('No randomUUID'); }, () => 'fixed-id', () => undefined]) {
    const saved = storage({ [prefix + 'revision']: randomUUID() });
    assert.equal(resolveChatSession(saved, 'revision', { reset: true, randomUUID: generator }), undefined);
    assert.equal(saved.getItem(prefix + 'revision'), null);
  }
});
test('storage contains only revision key and random ID, never message content or email-derived data', () => {
  const saved = storage();
  const id = randomUUID();
  resolveChatSession(saved, 'public-revision-hash', { randomUUID: () => id });
  assert.deepEqual([...saved.values], [[prefix + 'public-revision-hash', id]]);
  assert.equal(saved.length, 1);
});

