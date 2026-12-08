/* Deterministic incremental fetch fixture; no model calls or buffered route.fulfill streams. */
async function verifyChatStreamUI(page, baseUrl = 'http://127.0.0.1:3105') {
  const results = [];
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const serviceError = 'Sorry, I could not reach the chat service right now. Please try again.';
  const pageErrors = [];
  const onError = error => pageErrors.push(error.message);
  page.on('pageerror', onError);
  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(baseUrl);
      await page.evaluate(() => sessionStorage.clear());
      await page.reload();
      await page.waitForLoadState('networkidle');
      const readRouting = () => page.evaluate(() => Object.keys(sessionStorage)
        .filter(key => key.startsWith('chat-routing-session:')).map(key => ({ key, id: sessionStorage.getItem(key) })));
      const initialRouting = await readRouting();
      assert(initialRouting.length === 1 && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(initialRouting[0].id), 'Random routing session not initialized');
      await page.reload();
      await page.waitForLoadState('networkidle');
      assert((await readRouting())[0].id === initialRouting[0].id, 'Reload changed conversation routing session');
      if (width === 390) await page.getByRole('button', { name: 'Open chat', exact: true }).click();
      await page.evaluate(() => {
        const originalFetch = window.fetch.bind(window);
        const originalTimeout = window.setTimeout.bind(window);
        const fixture = window.__chatStreamFixture = {
          requests: [], originalFetch, originalTimeout, shortenTimeout: false,
        };
        window.setTimeout = (callback, delay, ...args) =>
          originalTimeout(callback, fixture.shortenTimeout && delay === 90000 ? 100 : delay, ...args);
        window.fetch = async (url, init) => {
          if (String(url) !== '/api/chat') return originalFetch(url, init);
          const body = JSON.parse(init.body);
          const request = { body, revision: fixture.nextRevision || body.contextRevision, controller: null, cancelled: false, closed: false };
          fixture.requests.push(request);
          const stream = new ReadableStream({
            start(controller) { request.controller = controller; },
            cancel() { request.cancelled = true; request.closed = true; },
          });
          request.emit = event => {
            if (!request.closed) request.controller.enqueue(new TextEncoder().encode(JSON.stringify(event) + '\n'));
          };
          request.close = () => { if (!request.closed) { request.closed = true; request.controller.close(); } };
          request.emit({ type: 'start', context_revision: request.revision });
          // Deliberately ignore fetch's AbortSignal. The client must cancel its reader too.
          return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson' } });
        };
      });
      const input = page.getByRole('textbox', { name: 'Message to digital twin' }).filter({ visible: true });
      const send = page.getByRole('button', { name: 'Send', exact: true }).filter({ visible: true });
      const reset = page.getByRole('button', { name: 'Reset chat', exact: true }).filter({ visible: true });
      const draft = page.locator('[data-chat-draft]').filter({ visible: true });
      const emit = (index, event) => page.evaluate(({ index, event }) => window.__chatStreamFixture.requests[index].emit(event), { index, event });
      const complete = (index, response) => page.evaluate(({ index, response }) => {
        const request = window.__chatStreamFixture.requests[index];
        request.emit({ type: 'done', response, context_revision: request.revision, decision: 'related', generated: true, model_used: 'browser-fixture' });
        request.close();
      }, { index, response });
      const start = async (question, count) => {
        await input.fill(question);
        await input.press('Enter');
        await page.waitForFunction(count => window.__chatStreamFixture.requests.length === count, count);
      };
      const storage = () => page.evaluate(() => Object.keys(sessionStorage)
        .filter(key => key.startsWith('chat-messages:'))
        .flatMap(key => JSON.parse(sessionStorage.getItem(key))));
      await input.fill('한글 조합 중');
      await input.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true });
      assert(await page.evaluate(() => window.__chatStreamFixture.requests.length) === 0, 'IME Enter sent a request');
      await start('Show public research', 1);
      assert(await page.evaluate(id => window.__chatStreamFixture.requests[0].body.sessionId === id, initialRouting[0].id), 'First request omitted routing session');
      await emit(0, { type: 'delta', text: 'PREVIEW_ONLY **draft** [CV](/cv) <img src=x onerror=alert(1)>' });
      await draft.waitFor();
      assert((await draft.textContent()).includes('PREVIEW_ONLY'), 'Draft not visible before done');
      assert(await draft.locator('a, strong, img').count() === 0, 'Draft interpreted markup');
      assert(!(JSON.stringify(await storage()).includes('PREVIEW_ONLY')), 'Draft entered sessionStorage');
      assert(await send.isDisabled(), 'Send not locked during stream');
      await input.fill('Duplicate request');
      await input.press('Enter');
      assert(await page.evaluate(() => window.__chatStreamFixture.requests.length) === 1, 'Duplicate request escaped shared lock');
      await emit(0, { type: 'delta', text: ' SECOND_CHUNK' });
      await page.waitForFunction(() => [...document.querySelectorAll('[data-chat-draft]')].some(node => node.textContent.includes('SECOND_CHUNK')));
      // The same active stream survives a switch between desktop and mobile.
      await page.setViewportSize({ width: width === 390 ? 1440 : 390, height: 900 });
      if (width === 1440) await page.getByRole('button', { name: 'Open chat', exact: true }).click();
      await draft.waitFor();
      assert((await draft.textContent()).includes('SECOND_CHUNK'), 'Other viewport lost shared draft');
      await page.setViewportSize({ width, height: 900 });
      await complete(0, '**FINAL_ANSWER** [Read CV](/cv)');
      await page.getByText('FINAL_ANSWER', { exact: true }).filter({ visible: true }).waitFor();
      assert(await draft.count() === 0, 'Draft remains after done');
      assert((await storage()).filter(message => message.content === '**FINAL_ANSWER** [Read CV](/cv)').length === 1, 'Completed answer stored more than once');
      assert(await page.getByRole('link', { name: 'Read CV', exact: true }).filter({ visible: true }).count() === 1, 'Completed Markdown link missing');
      await start('Follow up', 2);
      const followup = await page.evaluate(() => window.__chatStreamFixture.requests[1].body);
      assert(followup.stream === true, 'Stream opt-in absent');
      assert(followup.sessionId === initialRouting[0].id, 'Follow-up changed routing session');
      assert(followup.history.some(message => message.content === '**FINAL_ANSWER** [Read CV](/cv)'), 'Completed answer missing from history');
      assert(!JSON.stringify(followup).includes('PREVIEW_ONLY'), 'Draft leaked into follow-up');
      await complete(1, 'FOLLOWUP_DONE');
      await page.getByText('FOLLOWUP_DONE', { exact: true }).filter({ visible: true }).waitFor();

      await start('Reset during generation', 3);
      await emit(2, { type: 'delta', text: 'RESET_DRAFT' });
      await draft.waitFor();
      await reset.click();
      await page.waitForFunction(() => window.__chatStreamFixture.requests[2].cancelled);
      await start('New request after reset', 4);
      assert(await page.evaluate(id => window.__chatStreamFixture.requests[3].body.sessionId !== id, initialRouting[0].id), 'Reset retained routing session');
      await complete(2, 'LATE_OLD_RESPONSE');
      await emit(3, { type: 'delta', text: 'NEW_ACTIVE_DRAFT' });
      await draft.waitFor();
      assert((await draft.textContent()).includes('NEW_ACTIVE_DRAFT'), 'Old cleanup erased new request');
      await complete(3, 'AFTER_RESET_DONE');
      await page.getByText('AFTER_RESET_DONE', { exact: true }).filter({ visible: true }).waitFor();
      assert(!JSON.stringify(await storage()).includes('LATE_OLD_RESPONSE'), 'Reset accepted late response');
      assert(!JSON.stringify(await storage()).includes('RESET_DRAFT'), 'Reset retained draft');

      for (const mode of ['error', 'eof']) {
        await reset.click();
        const count = await page.evaluate(() => window.__chatStreamFixture.requests.length);
        await start('Failure ' + mode, count + 1);
        await emit(count, { type: 'delta', text: 'FAILED_PREVIEW_' + mode });
        await draft.waitFor();
        if (mode === 'error') await emit(count, { type: 'error', error_code: 'upstream_failed' });
        else await page.evaluate(index => window.__chatStreamFixture.requests[index].close(), count);
        await page.getByText(serviceError, { exact: true }).filter({ visible: true }).waitFor();
        assert(await draft.count() === 0, mode + ' left a draft visible');
        assert(!JSON.stringify(await storage()).includes('FAILED_PREVIEW'), mode + ' persisted a draft');
      }
      await reset.click();
      await page.evaluate(() => { window.__chatStreamFixture.shortenTimeout = true; });
      const count = await page.evaluate(() => window.__chatStreamFixture.requests.length);
      await start('Timed out request', count + 1);
      await page.getByText(serviceError, { exact: true }).filter({ visible: true }).waitFor();
      assert(await page.evaluate(index => window.__chatStreamFixture.requests[index].cancelled, count), 'Timeout did not cancel reader');
      assert(await draft.count() === 0, 'Timeout left draft');
      await page.evaluate(() => {
        window.__chatStreamFixture.shortenTimeout = false;
        window.__chatStreamFixture.nextRevision = 'b'.repeat(64);
      });
      await reset.click();
      const beforeRevision = (await readRouting())[0].id;
      await start('Question after deployment', count + 2);
      await complete(count + 1, 'NEW_REVISION_DONE');
      await page.getByText('NEW_REVISION_DONE', { exact: true }).filter({ visible: true }).waitFor();
      const afterRevision = await readRouting();
      assert(afterRevision.length === 1 && afterRevision[0].key === 'chat-routing-session:' + 'b'.repeat(64), 'Stale revision routing key remains');
      assert(afterRevision[0].id !== beforeRevision, 'Server revision did not rotate routing session');
      await start('Follow-up after deployment', count + 3);
      const revisedBody = await page.evaluate(index => window.__chatStreamFixture.requests[index].body, count + 2);
      assert(revisedBody.contextRevision === 'b'.repeat(64) && revisedBody.sessionId === afterRevision[0].id, 'Next request used stale routing session');
      await complete(count + 2, 'REVISION_FOLLOWUP_DONE');
      await page.getByText('REVISION_FOLLOWUP_DONE', { exact: true }).filter({ visible: true }).waitFor();
      await page.evaluate(() => {
        window.fetch = window.__chatStreamFixture.originalFetch;
        window.setTimeout = window.__chatStreamFixture.originalTimeout;
      });
      results.push({ width, incremental_preview: true, escaped_draft: true, no_partial_storage: true,
        shared_viewports: true, single_completion: true, completed_history: true, reset_cancellation: true,
        error_and_eof_cleanup: true, timeout_cleanup: true, ime_and_duplicate_lock: true,
        session_reload_reuse: true, session_reset_rotation: true, session_revision_rotation: true });
    }
    assert(pageErrors.length === 0, pageErrors.join('; '));
    return results;
  } finally {
    page.off('pageerror', onError);
    await page.evaluate(() => {
      if (window.__chatStreamFixture) {
        window.fetch = window.__chatStreamFixture.originalFetch;
        window.setTimeout = window.__chatStreamFixture.originalTimeout;
      }
    });
  }
}
