/* Chat footer entry point only; the evaluation page content is verified separately. */
async function verifyChatEvaluationLink(page, baseUrl = 'http://127.0.0.1:3105') {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const results = [];
  const errors = [];
  const onError = error => errors.push(error.message);
  page.on('pageerror', onError);
  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(baseUrl);
      await page.waitForLoadState('networkidle');
      if (width === 390) await page.getByRole('button', { name: 'Open chat', exact: true }).click();
      const input = page.getByRole('textbox', { name: 'Message to digital twin' }).filter({ visible: true });
      const notes = page.getByRole('link', { name: 'Model & test notes', exact: true }).filter({ visible: true });
      assert(await notes.count() === 1, 'Expected one visible evaluation link');
      assert(await notes.getAttribute('href') === '/chat/evaluation', 'Incorrect evaluation destination');
      assert(await notes.getAttribute('target') !== '_blank', 'Evaluation link unexpectedly opens a new tab');
      assert(await page.locator('nav a[href="/chat/evaluation"]').count() === 0, 'Evaluation link appeared in main navigation');
      const inputBox = await input.boundingBox();
      const linkBox = await notes.boundingBox();
      assert(linkBox.y >= inputBox.y + inputBox.height, 'Evaluation link is not below chat input');
      const styles = await notes.evaluate(node => {
        const style = getComputedStyle(node);
        return { fontSize: style.fontSize, color: style.color, paddingTop: parseFloat(style.paddingTop),
          muted: getComputedStyle(document.documentElement).getPropertyValue('--muted').trim() };
      });
      assert(styles.fontSize === '11px', 'Evaluation link text is not 11px');
      assert(styles.paddingTop >= 8 && linkBox.height >= 32, 'Evaluation link lacks a padded touch target');
      assert(await notes.evaluate(node => node.style.color === 'var(--muted)'), 'Evaluation link lost muted styling');
      await input.fill('');
      await input.focus();
      await page.keyboard.press('Tab');
      assert(await notes.evaluate(node => node === document.activeElement && node.matches(':focus-visible')), 'Keyboard cannot reach visible evaluation-link focus');
      assert(await notes.evaluate(node => parseFloat(getComputedStyle(node).outlineWidth) >= 2), 'Evaluation link has no visible focus outline');
      await page.keyboard.press('Enter');
      await page.waitForURL('**/chat/evaluation');
      await page.getByRole('heading', { level: 1 }).waitFor();
      assert(await page.getByRole('textbox', { name: 'Message to digital twin' }).count() === 0, 'Evaluation page did not use standalone layout');
      assert(await page.getByRole('button', { name: 'Close chat', exact: true }).count() === 0, 'Mobile sheet remains open after navigation');
      assert(await page.locator('nav a[href="/chat/evaluation"]').count() === 0, 'Evaluation appeared in navigation');
      results.push({ width, below_input: true, subtle_11px: true, padded_touch_target: true,
        keyboard_focus: true, same_tab_navigation: true, standalone_destination: true, mobile_sheet_closed: true });
    }
    assert(errors.length === 0, errors.join('; '));
    return results;
  } finally {
    page.off('pageerror', onError);
  }
}

