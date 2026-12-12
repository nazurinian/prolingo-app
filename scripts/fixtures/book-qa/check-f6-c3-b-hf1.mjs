import assert from 'node:assert/strict';

export async function checkBookBatchCapacity({ evaluate }) {
  const result = await evaluate(`(async () => {
    const connection = fixtureBook();
    const { session, audio, presetDownloads: downloads, presetDrafts: drafts } = connection;
    const { buildBookTargetHierarchy, buildDirectVariantsFromHolders, collectAllTreeLeaves, createBlankBatchHolder, getRoleListForBook } =
      await import('/src/components/text/book/audioControlCenter/audioControlCenterUtils.js');
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { buildBookPackageCompanion, remapBookPackageCompanion } = await import('/src/domain/text/bookPortablePackageDomain.js');
    const current = fixtureProps('[data-text-structured-player]', 'documentTree');
    const scene = current.blocks.find(card => card.blockType === 'conversation');
    const paragraph = current.blocks.find(card => card.blockType === 'paragraph');
    const first = paragraph.segments[0];
    session.navigate({ workspaceId: current.id, cardId: paragraph.id, segmentId: first.id });
    const edit = await session.dispatch({ type: 'segment.update', payload: { id: first.id, text: scene.segments[0].text } });
    if (!edit.ok) throw Error(edit.error.message);
    session.navigate({ workspaceId: current.id });
    const workspace = resolveTextLibraryDocumentTree(session.getSnapshot(), current.id);
    const book = { workspaceId: workspace.id, workspaceUid: workspace.uid };
    const hierarchy = buildBookTargetHierarchy(workspace);
    const leaves = collectAllTreeLeaves(hierarchy);
    const roles = getRoleListForBook(workspace);
    const speakers = roles.filter(role => role.kind === 'speaker');
    const roleOfFirst = leaves.find(leaf => leaf.ownerUid === scene.segments[0].uid).roleKey;
    const channels = ['text', 'meaning'];
    const voices = { text: ['en-GB-SoniaNeural', 'en-GB-RyanNeural', 'en-GB-LibbyNeural', 'en-GB-ThomasNeural'],
      meaning: ['id-ID-GadisNeural', 'id-ID-ArdiNeural'] };
    const makeProfile = (channel, index, role = 0) => ({
      voiceId: voices[channel][(index + role) % voices[channel].length], pitch: index * 3, rate: role + index
    });
    const stamp = () => ({ expectedRevision: session.getState().revision, expectedCoverageRevision: audio.getCoverageRevision(), isCurrent: () => true });
    const exactLeaf = leaves.find(leaf => leaf.ownerUid === first.uid);
    const fullLeaf = leaves.find(leaf => leaf.representation === 'full-conversation' && leaf.ownerUid === scene.uid);
    const settingsBefore = JSON.stringify(connection.ordinaryPlayback.get(workspace.uid).value);
    const holder = (index, arrangement, enabled, representations, selected) => {
      const holder = createBlankBatchHolder(index);
      holder.savedSnapshot = { ...holder.draft, channels: enabled, scopeMode: selected ? 'selected' : 'all',
        representations, selectedOwners: selected ?? [],
        singleByChannel: Object.fromEntries(enabled.map(channel => [channel, makeProfile(channel, index)])),
        comboByChannel: Object.fromEntries(enabled.map(channel => [channel, Object.fromEntries(roles.map((role, r) =>
          [role.key, makeProfile(channel, index, r)]))])) };
      return holder;
    };
    const compile = (holders, arrangement) => holders.map(holder => buildDirectVariantsFromHolders({
      holders: [holder], arrangement, workspace, hierarchy
    }));
    const fourSingle = [holder(0, 'single', ['text'], ['split'], [exactLeaf.id]), holder(1, 'single', ['meaning'], ['split'], [exactLeaf.id]),
      holder(2, 'single', channels, ['split'], [exactLeaf.id]), holder(3, 'single', ['text'], ['split'], [exactLeaf.id])];
    const singles = await downloads.previewHolders({ arrangement: 'single', holders: compile(fourSingle, 'single'), ...stamp() });
    const noAuto = fixtureSynthesisCalls === 0;
    const singleResult = await downloads.confirm(singles);
    if (singleResult.stopped) throw Error(JSON.stringify(singleResult.stopped));
    const formats = ['main-title', 'paragraph-heading', 'scene-heading', 'split', 'full-paragraph'];
    const casts = Array.from({ length: 4 }, (_, index) => holder(index, 'combination', channels, formats));
    casts[0].savedSnapshot.comboByChannel.text.narratorSplit = fourSingle[0].savedSnapshot.singleByChannel.text;
    casts[1].savedSnapshot.comboByChannel.text[roleOfFirst] = casts[0].savedSnapshot.comboByChannel.text.narratorSplit;
    const compiled = compile(casts, 'combination');
    const core = () => downloads.previewHolders({ arrangement: 'combination', holders: compiled, ...stamp() });
    const oldLimit = await downloads.previewDirect({ arrangement: 'combination', variants: compiled.flat(), ...stamp() }).then(() => null, error => error.code);
    const oversized = await downloads.previewHolders({ arrangement: 'combination', holders: [Array(2049).fill(compiled[0][0])], ...stamp() })
      .then(() => null, error => error.code);
    const largeSelection = { ...compiled[0][0], scope: { ...book, selected: Array(256).fill(exactLeaf.owner) } };
    const excessiveTargets = await downloads.previewHolders({ arrangement: 'combination', holders: [Array(65).fill(largeSelection)], ...stamp() })
      .then(() => null, error => error.code);
    const fifthHolder = await Promise.resolve().then(() => downloads.previewHolders({ arrangement: 'combination',
      holders: [...compiled, compiled[0]], ...stamp() })).then(() => null, error => error.code);
    const beforeCancel = await core();
    const actual = beforeCancel.preview.jobs.flatMap(job => job.rows).filter(row => row.request);
    const expected = new Set(casts.flatMap(holder => leaves.filter(leaf => leaf.representation === 'split').flatMap(leaf =>
      channels.map(channel => {
        const render = holder.savedSnapshot.comboByChannel[channel][leaf.roleKey];
        return [leaf.ownerUid, channel, render.voiceId, render.pitch, render.rate].join('|');
      }))));
    const actualSplit = new Set(actual.filter(row => row.representation === 'split').map(row => {
      const { voiceId, pitch, rate } = row.request.descriptor;
      return [row.ownerUid, row.channel, voiceId, pitch, rate].join('|');
    }));
    const exactCast = expected.size === actualSplit.size && [...expected].every(key => actualSplit.has(key));
    const reducedSynthesis = beforeCancel.preview.totals.uniqueNewSynthesis < beforeCancel.preview.totals.missing;
    const controller = new AbortController();
    let lastCommitted = 0;
    let monotonic = true;
    const partial = await downloads.confirm(beforeCancel, { signal: controller.signal, onProgress: progress => {
      monotonic &&= progress.totalCommitted >= lastCommitted;
      lastCommitted = progress.totalCommitted;
      if (progress.jobIndex >= 8 && progress.committed > 0) controller.abort();
    } });
    const inv = () => connection.presetAudio.verifyInventory({ scope: book, ...stamp() });
    const partialInventory = await inv();
    const retry = await core();
    const mockedBefore = fixtureSynthesisCalls;
    const complete = await downloads.confirm(retry);
    if (complete.stopped) throw Error(JSON.stringify(complete.stopped));
    const mocked = fixtureSynthesisCalls - mockedBefore;
    const verified = await core();
    const refreshed = await inv();
    const staleHandle = await core();
    await connection.refresh();
    const stale = (await downloads.confirm(staleHandle)).stopped?.code;
    const commitLimit = await audio.submit(Array(33).fill(actual[0].request)).then(() => null, error => error.code);

    const fullHolder = holder(0, 'combination', ['text'], ['split', 'full-conversation'], [fullLeaf.id]);
    fullHolder.savedSnapshot.comboByChannel.text[roleOfFirst].pitch = 19;
    const full = await downloads.previewHolders({ arrangement: 'combination', holders: compile([fullHolder], 'combination'), ...stamp() });
    const fullRows = full.preview.jobs.flatMap(job => job.rows);
    const fullRow = fullRows.find(row => row.representation === 'full-conversation');
    const inputVoices = fullRow.dependencies.map(id => fullRows.find(row => row.id === id).request.descriptor.voiceId);
    const fullConfirm = await downloads.confirm(full);
    if (fullConfirm.stopped) throw Error(JSON.stringify(fullConfirm.stopped));
    const fullReady = (await inv()).byChannel.text.storedFull.some(slot => slot.ownerUid === scene.uid);

    const fullToSave = await downloads.previewHolders({ arrangement: 'combination', holders: compile([fullHolder], 'combination'), ...stamp() });
    const fullDraft = await downloads.draftFromDirect(fullToSave, { name: 'Only this Full Conversation',
      scopeMode: 'selected', selections: fullToSave.choices.map(choice => ({ id: choice.id })) });
    const saved = await drafts.publish(fullDraft, 'first-save');
    const scopeView = (await downloads.previewPresets({ presets: [saved], scope: book, channels,
      representations: ['split', 'full-conversation'], ...stamp() })).jobs[0].rows;
    const currentBook = () => resolveTextLibraryDocumentTree(session.getSnapshot(), workspace.id);
    const companion = buildBookPackageCompanion(currentBook(), [{ packageId: saved.packageId, revision: saved.revision }]);
    const remapped = remapBookPackageCompanion(companion, currentBook())[0];
    const json = session.exportBookJson('workspace');
    const copied = await session.dispatch({ type: 'bookPack.import', payload: { candidate: json, destination: { kind: 'root' } } });
    if (!copied.ok) throw Error(copied.error.message);
    const copy = resolveTextLibraryDocumentTree(session.getSnapshot(), copied.result.documentIds[0]);
    const copyRecipe = remapBookPackageCompanion(companion, copy)[0];
    const copyScope = copyRecipe.recipe.downloadScope.text.selected[0];
    const allPreset = await downloads.draftFromDirect(await core(), { name: 'Invalid', selections: [] }).then(() => null, error => error.code);
    const allPlan = await downloads.previewHolders({ arrangement: 'combination', holders: [compiled[0]], ...stamp() });
    const allDraft = await downloads.draftFromDirect(allPlan, { name: 'All Split', scopeMode: 'all',
      selections: allPlan.choices.map(choice => ({ id: choice.id })) });
    const allRecipe = await drafts.publish(allDraft, 'first-save');
    const linked = connection.presetAudio.describeNavigation({ action: 'download', scope: { ...book, selected: [exactLeaf.owner] },
      channels: ['text'], representations: ['split'], packageContext: { workspaceUid: book.workspaceUid,
        packageId: allRecipe.packageId, revision: allRecipe.revision } });
    const presetPlan = values => downloads.previewPresets({ presets: [allRecipe], scope: book,
      channels: ['text'], representations: ['split'], ...values, ...stamp() });
    const selectedPreset = await presetPlan({ route: linked });
    const broadPreset = await presetPlan({});
    return { singleJobs: singles.preview.jobs.length, singleBindings: singleResult.committed, noAuto, exactCast,
      comboJobs: beforeCancel.preview.jobs.length, verifiedBefore: beforeCancel.preview.totals.ready,
      reducedSynthesis, oldLimit, oversized, excessiveTargets, fifthHolder, partial: [partial.committed, partial.remaining, partial.stopped?.code],
      monotonic, jobsBeforeCancel: partial.jobs.length, fullNewInputs: full.preview.totals.uniqueNewSynthesis,
      retrySynthesis: retry.preview.totals.uniqueNewSynthesis, mocked, remaining: verified.preview.totals.missing,
      inventoryGrew: refreshed.byChannel.text.profiles.length > partialInventory.byChannel.text.profiles.length,
      stale, commitLimit, fullReady, orderedCast: inputVoices.join() === scene.segments.filter(segment => segment.text?.trim()).map(segment => {
        const leaf = leaves.find(leaf => leaf.ownerUid === segment.uid);
        return fullHolder.savedSnapshot.comboByChannel.text[leaf.roleKey].voiceId;
      }).join(),
      speakerCount: speakers.length, fullOnly: scopeView.filter(row => row.request).map(row => [row.channel, row.representation, row.ownerUid]),
      fullOwner: fullLeaf.ownerUid, prerequisiteCount: fullRow.dependencies.length, portable: !remapped.unresolved.length
        && JSON.stringify(remapped.recipe.downloadScope) === JSON.stringify(saved.downloadScope)
        && !copyRecipe.unresolved.length && copyScope.ownerUid !== fullLeaf.ownerUid,
      allPreset, exactPreset: selectedPreset.jobs[0].rows.length === 1 && selectedPreset.jobs[0].rows[0].ownerUid === first.uid,
      broadPreset: broadPreset.jobs[0].rows.length > 1, settingsPreserved: settingsBefore === JSON.stringify(connection.ordinaryPlayback.get(workspace.uid).value) };
  })()`);
  assert.equal(result.singleJobs, 4);
  assert.equal(result.singleBindings, 5);
  assert.equal(result.noAuto, true);
  assert(result.comboJobs > 8);
  assert(result.speakerCount > 1);
  assert(result.verifiedBefore > 0);
  assert.equal(result.exactCast, true);
  assert.equal(result.reducedSynthesis, true);
  assert.equal(result.oldLimit, 'INVALID_AUDIO_PLAN');
  assert.equal(result.oversized, 'AUDIO_PLAN_LIMIT');
  assert.equal(result.excessiveTargets, 'AUDIO_PLAN_LIMIT');
  assert.equal(result.fifthHolder, 'INVALID_AUDIO_PLAN');
  assert(result.partial[0] >= 3 && result.partial[1] > 0);
  assert.equal(result.partial[2], 'AUDIO_CANCELLED');
  assert(result.jobsBeforeCancel > 8);
  assert.equal(result.monotonic, true);
  assert.equal(result.retrySynthesis, result.mocked);
  assert.equal(result.remaining, 0);
  assert.equal(result.inventoryGrew, true);
  assert.equal(result.stale, 'AUDIO_PLAN_STALE');
  assert.equal(result.commitLimit, 'INVALID_AUDIO_REQUEST');
  assert.equal(result.fullReady, true);
  assert(result.fullNewInputs > 0);
  assert.equal(result.orderedCast, true);
  assert.deepEqual(result.fullOnly.filter(row => row[1] === 'full-conversation'), [['text', 'full-conversation', result.fullOwner]]);
  assert.equal(result.fullOnly.length, result.prerequisiteCount + 1);
  assert.equal(result.portable, true);
  assert.equal(result.allPreset, 'INVALID_PRESET_SELECTION');
  assert.equal(result.exactPreset, true);
  assert.equal(result.broadPreset, true);
  assert.equal(result.settingsPreserved, true);
  console.log(`PASS B7 HF1: four Single holders, ${result.comboJobs} bilingual cast jobs, receipt-safe cancel/retry, exact scoped Full and Preset downloads`);
}
