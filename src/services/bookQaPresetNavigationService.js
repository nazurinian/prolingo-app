import { freezeTextManagementView } from '../domain/text/textDataManagementDomain.js';
import { listBookPortableTargets } from '../domain/text/bookPortableAudioDomain.js';
import { getTextStructuredSegmentSpeakerId } from '../domain/text/textStructuredSpeakerIdentityDomain.js';
import { assertBookGenerationPackage, BOOK_HOLDER_MAX_ROWS, captureBookGenerateMissing, selectBookAudioTargets,
  validateBookExactRequirement } from './audio/bookQaGenerateMissingService.js';

const invalidRoute = message => { throw Object.assign(new Error(message), { code: 'INVALID_PRESET_ROUTE' }); };
export const narrowBookDownloadScope = (scope, channels, representations) => scope.selected ? {
  ...scope, selected: scope.selected.flatMap(owner => {
    const selectedChannels = (owner.channels ?? channels).filter(channel => channels.includes(channel));
    const selectedRepresentations = (owner.representations ?? representations).filter(representation => representations.includes(representation));
    return selectedChannels.length && selectedRepresentations.length
      ? [{ ...owner, channels: selectedChannels, representations: selectedRepresentations }] : [];
  })
} : scope;

export const localDownloadChoiceKey = ({ channel, role }) => JSON.stringify([channel, role]);
const localTargetKey = ({ ownerUid, representation }) => JSON.stringify([ownerUid, representation]);
const localRepresentations = ['main-title', 'paragraph-heading', 'scene-heading', 'full-paragraph', 'split'];
const identifyLocalRole = row => {
  if (row.representation === 'main-title') return 'title';
  if (row.representation.endsWith('-heading')) return 'heading';
  if (row.representation === 'full-paragraph') return 'narratorFull';
  if (row.block?.blockType === 'paragraph') return 'narratorSplit';
  const speaker = getTextStructuredSegmentSpeakerId(row.segment);
  return speaker && `speaker:${speaker}`;
};

const captureLocalTargets = (snapshot, book, localTargets) => {
  if (!Array.isArray(localTargets) || !localTargets.length || localTargets.length > BOOK_HOLDER_MAX_ROWS) {
    invalidRoute('Choose a smaller set of identified Local Audio targets.');
  }
  const native = new Map(listBookPortableTargets(snapshot, book.workspaceId).map(row =>
    [localTargetKey({ ownerUid: row.owner.uid, representation: row.representation }), row]));
  const seen = new Set();
  return localTargets.map(target => {
    if (!target || Object.getPrototypeOf(target) !== Object.prototype
      || Object.keys(target).some(key => !['ownerUid', 'representation', 'channel', 'role', 'profile'].includes(key))
      || !['text', 'meaning'].includes(target.channel) || !localRepresentations.includes(target.representation)
      || !Object.hasOwn(target, 'profile')) invalidRoute('Choose an exact Local Audio target or an explicit unassigned slot.');
    const key = localTargetKey(target);
    const row = native.get(key);
    const role = row && identifyLocalRole(row);
    const binding = JSON.stringify([key, target.channel]);
    if (!role || role !== target.role || seen.has(binding)) invalidRoute('Review the current Local Audio targets again.');
    seen.add(binding);
    if (target.profile !== null) validateBookExactRequirement(row, target.channel, { profile: target.profile });
    const { cardId, cardUid, segmentId, segmentUid } = row.native;
    const owner = target.representation === 'main-title' ? { heading: 'main-title' }
      : { cardId, cardUid, ...(segmentId ? { segmentId, segmentUid } : {}) };
    return { target, owner };
  });
};

export const compileLocalDownloadJobs = (snapshot, route, choices, optionsByChannel) => {
  const { workspaceId, workspaceUid } = route.scope ?? {};
  const book = { workspaceId, workspaceUid };
  assertBookGenerationPackage(snapshot, { scope: book });
  const captured = captureLocalTargets(snapshot, book, route.localTargets);
  const pending = new Set(captured.flatMap(({ target }) => target.profile === null ? [localDownloadChoiceKey(target)] : []));
  if (!choices || Object.getPrototypeOf(choices) !== Object.prototype || Object.keys(choices).length !== pending.size
    || Object.keys(choices).some(key => !pending.has(key))) invalidRoute('Choose a recording voice for each unassigned role and language.');
  const jobs = new Map();
  for (const { target, owner } of captured) {
    const { channel, representation } = target;
    const profile = target.profile ?? choices[localDownloadChoiceKey(target)]?.[representation];
    if (!profile) invalidRoute('Choose an exact voice for each unassigned audio format.');
    const key = JSON.stringify([channel, representation, profile]);
    if (!jobs.has(key)) jobs.set(key, { scope: { ...book, selected: [] }, channels: [channel], representations: [representation],
      exactRequirement: { profile }, optionsByChannel });
    jobs.get(key).scope.selected.push(owner);
  }
  return [...jobs.values()];
};

export const describeBookPresetNavigation = (snapshot, { action, scope, packageContext, channels, representations, focusOrigin, profile, requirements, localTargets }) => {
  if (!['download', 'import', 'edit'].includes(action) || action === 'edit' && !packageContext) {
    invalidRoute('Choose a contextual Download, Import or Edit destination.');
  }
  if ((profile !== undefined || requirements !== undefined) && (action !== 'download' || packageContext
    || profile !== undefined && requirements !== undefined)) invalidRoute('Recording requirements belong to Default Download.');
  const { workspaceId, workspaceUid } = scope ?? {};
  const book = { workspaceId, workspaceUid };
  assertBookGenerationPackage(snapshot, { scope: book, packageContext });
  const focus = structuredClone(focusOrigin ?? null);
  if (localTargets !== undefined) {
    if (action !== 'download' || packageContext || profile !== undefined || requirements !== undefined
      || Object.keys(scope).some(key => !['workspaceId', 'workspaceUid'].includes(key))) invalidRoute('Open an exact Local Audio download scope.');
    captureLocalTargets(snapshot, book, localTargets);
    return freezeTextManagementView({ area: 'audio-download', view: 'local-missing', scope: book,
      localTargets: structuredClone(localTargets), focusOrigin: focus });
  }
  if (action === 'import') return freezeTextManagementView({ area: 'audio-import-export', view: 'import', scope: book, focusOrigin: focus });
  const target = captureBookGenerateMissing({ scope, channels, representations, packageContext });
  const { targets, union } = selectBookAudioTargets(snapshot, target.scope, target.representations, target.channels);
  if (profile !== undefined) {
    if (target.channels.length !== 1 || target.representations.includes('full-conversation')) invalidRoute('Use scoped requirements for multiple channels or Conversation audio.');
    for (const row of targets) validateBookExactRequirement(row, target.channels[0], { profile });
  }
  if (requirements !== undefined) {
    if (!Array.isArray(requirements) || !requirements.length || requirements.length > 8) invalidRoute('Choose one to eight scoped recording requirements.');
    for (const requirement of requirements) {
      if (!requirement || Object.getPrototypeOf(requirement) !== Object.prototype
        || Object.keys(requirement).some(key => !['owner', 'channel', 'representation', 'profile', 'inputs'].includes(key))
        || !target.channels.includes(requirement.channel) || !target.representations.includes(requirement.representation)
        || Object.hasOwn(requirement, 'profile') === Object.hasOwn(requirement, 'inputs')
        || Object.hasOwn(requirement, 'inputs') !== (requirement.representation === 'full-conversation')) {
        invalidRoute('Each requirement must select an exact channel, representation and recording or ordered inputs.');
      }
      const job = captureBookContextualRequirement(target.scope, requirement);
      const matches = selectBookAudioTargets(snapshot, job.scope, job.representations, job.channels).targets;
      if (requirement.inputs && matches.length !== 1) invalidRoute('Select one identified Card for ordered Conversation inputs.');
      for (const row of matches) {
        const parent = targets.find(candidate => candidate.representation === row.representation && candidate.owner.uid === row.owner.uid);
        if (!union.get(parent)?.has(requirement.channel)) invalidRoute('Recording requirements must stay inside the contextual scope.');
        validateBookExactRequirement(row, requirement.channel, job.exactRequirement);
      }
    }
    if (target.channels.some(channel => !requirements.some(requirement => requirement.channel === channel))) {
      invalidRoute('Capture a recording requirement for each selected channel.');
    }
  }
  const destination = action === 'edit' ? { area: 'preset-editor', view: 'edit' }
    : { area: 'audio-download', view: packageContext ? 'preset' : 'default' };
  return freezeTextManagementView({ ...destination, scope: target.scope, channels: target.channels, representations: target.representations,
    packageContext: target.packageContext ?? null, ...(profile !== undefined ? { profile: structuredClone(profile) } : {}),
    ...(requirements !== undefined ? { requirements: structuredClone(requirements) } : {}), focusOrigin: focus });
};

export const captureBookContextualRequirement = (scope, { owner, channel, representation, profile, inputs }) => {
  if (owner !== undefined && (!owner || Object.getPrototypeOf(owner) !== Object.prototype || Object.hasOwn(owner, 'workspaceId')
    || Object.hasOwn(owner, 'workspaceUid') || Object.hasOwn(owner, 'selected'))) invalidRoute('Choose a native owner in this Book.');
  const { workspaceId, workspaceUid } = scope;
  const target = owner === undefined ? narrowBookDownloadScope(scope, [channel], [representation]) : { workspaceId, workspaceUid, ...owner };
  const job = { scope: target, channels: [channel], representations: [representation],
    exactRequirement: inputs === undefined ? { profile } : { inputs } };
  captureBookGenerateMissing(job);
  return job;
};
