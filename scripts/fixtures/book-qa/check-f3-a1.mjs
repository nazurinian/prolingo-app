import assert from 'node:assert/strict';

export async function checkPackagePreferenceConsistency({ evaluate, wait }) {
  const q = JSON.stringify;
  const click = async selector => {
    await wait(`Boolean(document.querySelector(${q(selector)}) && !document.querySelector(${q(selector)}).disabled)`, selector);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };
  const create = async name => {
    await click('[data-book-qa-pkg-create-current]');
    await evaluate(`setControlValue(document.querySelector('[data-book-qa-pkg-name-input]'), ${q(name)}); true`);
    await click('[data-book-qa-pkg-form-submit]');
    return wait(`fixtureBook().packages.list(f3Uid).find(recipe => recipe.name === ${q(name)})?.packageId`, name);
  };
  await evaluate(`window.f3Uid = fixtureProps('[data-text-structured-player]', 'documentTree').uid;
    window.f3StorageKey = 'prolingo-book-package-playback-v1:' + JSON.stringify([fixtureBook().dbName, f3Uid]); true`);
  await click('[data-book-qa-open-studio="library"]');
  const initial = await create('Concurrent settings');
  await click('[data-book-qa-pkg-activate-btn]');
  await wait(`fixtureBook().packages.getPlayback(f3Uid).value.packageId === ${q(initial)}`, 'initial selection');

  await evaluate("window.f3Tab = open(location.href, 'prolingo-f3-a1'); true");
  try {
    await wait(`Boolean(f3Tab?.document.querySelector('input[aria-label="Opt in to isolated Book QA storage"]'))`, 'second tab opt-in');
    await evaluate(`f3Tab.document.querySelector('input[aria-label="Opt in to isolated Book QA storage"]').click(); true`);
    await wait(`[...f3Tab.document.querySelectorAll('button')].some(button => button.textContent.includes('Load / Connect existing') && !button.disabled)`,
      'second tab can connect');
    await evaluate(`[...f3Tab.document.querySelectorAll('button')].find(button => button.textContent.includes('Load / Connect existing')).click(); true`);
    await wait("Boolean(f3Tab.document.querySelector('[data-book-qa-indicator]'))", 'second tab connected');
    const concurrency = await evaluate(`(async () => {
      f3Tab.fixtureProps = f3Tab.Function('return (' + fixtureProps.toString() + ')')();
      f3Tab.fixtureBook = f3Tab.Function("return fixtureProps('[data-book-qa-indicator]', 'bookQaConnection')");
      f3Tab.f3Uid = f3Uid;
      const a = fixtureBook().packages;
      const b = f3Tab.fixtureBook().packages;
      const pre = [a.getPlayback(f3Uid).value.rates, b.getPlayback(f3Uid).value.rates];
      let release, locked;
      const acquired = new Promise(resolve => { locked = resolve; });
      const blocker = navigator.locks.request(f3StorageKey, async () => {
        await new Promise(resolve => { release = resolve; locked(); });
      });
      await acquired;
      const editA = a.updatePlayback(f3Uid, current => ({ rates: [...current.rates, { scope: 'global', channel: 'text', rate: 1.3 }] }));
      const editB = f3Tab.eval("fixtureBook().packages.updatePlayback(f3Uid, current => ({ rates: [...current.rates, { scope: 'global', channel: 'meaning', rate: 0.8 }] }))");
      let pending;
      for (let attempt = 0; attempt < 30; attempt++) {
        pending = (await navigator.locks.query()).pending.filter(lock => lock.name === f3StorageKey);
        if (pending.length === 2) break;
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      release();
      await Promise.all([blocker, editA, editB]);
      return { pre, waiting: pending.length, rates: JSON.parse(localStorage.getItem(f3StorageKey)).rates };
    })()`);
    assert.deepEqual(concurrency.pre, [[], []]);
    assert.equal(concurrency.waiting, 2);
    assert.deepEqual(Object.fromEntries(concurrency.rates.map(({ channel, rate }) => [channel, rate])), { text: 1.3, meaning: 0.8 });
    await wait(`[fixtureBook(), f3Tab.fixtureBook()].every(connection => connection.packages.getPlayback(f3Uid).value.rates.length === 2)`,
      'both tabs receive both scoped writes');

    const next = await create('New recipe in tab A');
    await click('[data-book-qa-pkg-activate-btn]');
    await wait(`fixtureBook().packages.getPlayback(f3Uid).value.packageId === ${q(next)}
      && f3Tab.fixtureBook().packages.getPlayback(f3Uid).value.packageId === null`, 'older catalog uses the effective A4 projection');
    const stale = await evaluate(`(async () => {
      try { await f3Tab.eval("fixtureBook().packages.updatePlayback(f3Uid, { policy: 'skip' })"); }
      catch (error) { return error.message; }
    })()`);
    assert.match(stale, /Refresh the Book library/u);
    assert.equal(await evaluate('JSON.parse(localStorage.getItem(f3StorageKey)).packageId'), next);
    await evaluate('f3Tab.fixtureBook().refresh()');
    await wait(`f3Tab.fixtureBook().packages.getPlayback(f3Uid).value.packageId === ${q(next)}`, 'second tab refresh resolves selected recipe');

    await click('[data-book-qa-studio-tab="workspace"]');
    await click('[data-book-qa-ws-pkg-mode="tts-only"]');
    await wait(`document.querySelector('[data-book-qa-studio-package-select]').disabled`, 'valid retained package is locked');
    await click('[data-book-qa-studio-tab="library"]');
    await click(`[data-book-qa-pkg-item="${next}"]`);
    await click('[data-book-qa-pkg-delete-btn]');
    await click('[data-book-qa-pkg-confirm-delete]');
    await wait(`fixtureBook().packages.getPlayback(f3Uid).value.source === 'local'
      && !fixtureBook().packages.getPlayback(f3Uid).value.packageId`, 'deletion clears effective source and selection');
    await evaluate('f3Tab.fixtureBook().refresh()');
    assert.equal(await evaluate('f3Tab.fixtureBook().packages.getPlayback(f3Uid).value.source'), 'local');
    await evaluate(`setControlValue(document.querySelector('[data-book-qa-studio-package-select]'), ${q(initial)}); true`);
    await wait(`f3Tab.fixtureBook().packages.getPlayback(f3Uid).value.packageId === ${q(initial)}`, 'header activation succeeds and reaches sibling tab');
    assert.equal(await evaluate('JSON.parse(localStorage.getItem(f3StorageKey)).rates.length'), 2);
    console.log('PASS F3-A1 queued cross-tab writes, storage sync, stale catalog refresh, deleted TTS lock and header activation');
  } finally {
    await evaluate('f3Tab?.close(); true');
  }
}
