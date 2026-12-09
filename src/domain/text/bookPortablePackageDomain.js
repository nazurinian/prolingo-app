import { isBookAudioPackageRecipe, readBookAudioPackages } from './bookQaAudioPackageDomain.js';
import { isBookBodyAudioCard, bookAudioError } from './bookQaAudioDomain.js';
import { isBookQaWorkspace } from './bookQaCapabilities.js';
import { normalizeTextGlobalUid } from './textGlobalIdentityDomain.js';
import { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } from './textStructuredSpeakerIdentityDomain.js';
import { resolveTextLibraryDocumentTree } from './textLibraryDomain.js';
import { canonicalJsonStringify } from './textCanonicalFingerprintDomain.js';

export const BOOK_PACKAGE_COMPANION_FILENAME = 'prolingo-book-audio-packages.json';
export const BOOK_PACKAGE_COMPANION_TYPE = 'prolingo-book-audio-packages';
export const BOOK_PACKAGE_COMPANION_LIMIT = 4 * 1024 ** 2;
const MAX_OWNERS = 16 * 256;
const fail = (message, code = 'INVALID_PACKAGE_COMPANION') => { throw bookAudioError(code, message); };
const fields = (value, required, optional = []) => value && Object.getPrototypeOf(value) === Object.prototype
  && required.every(key => Object.hasOwn(value, key)) && Object.keys(value).every(key => required.includes(key) || optional.includes(key));
const token = value => typeof value === 'string' && value.length > 0 && value.length <= 128 && value.trim() === value;
const uid = (value, kind) => token(value) && normalizeTextGlobalUid(value, kind) === value;
const unique = values => new Set(values).size === values.length;
const bytes = value => new TextEncoder().encode(canonicalJsonStringify(value)).length;
const validTable = (rows, kind, max, extra = [], optional = []) => Array.isArray(rows) && rows.length <= max
  && Array.from(rows).every(row => fields(row, ['id', 'uid', ...extra], optional) && token(row.id) && uid(row.uid, kind))
  && unique(rows.map(row => row.id)) && unique(rows.map(row => row.uid));
const by = (rows, field) => new Map(rows.map(row => [row[field], row]));

export const validateBookPackageCompanion = value => {
  if (value?.packageType === BOOK_PACKAGE_COMPANION_TYPE && ![1, 2].includes(value.schemaVersion)) {
    fail('This Portable Package recipe version is unsupported.', 'UNSUPPORTED_PACKAGE_VERSION');
  }
  if (!fields(value, ['packageType', 'schemaVersion', 'workspace', 'recipes', 'owners'])
    || value.packageType !== BOOK_PACKAGE_COMPANION_TYPE
    || !fields(value.workspace, ['id', 'uid', 'textLanguage', 'meaningLanguage'])
    || !token(value.workspace.id) || !uid(value.workspace.uid, 'WORKSPACE')
    || !token(value.workspace.textLanguage) || !token(value.workspace.meaningLanguage)
    || !Array.isArray(value.recipes) || !value.recipes.length || value.recipes.length > 16
    || !Array.from(value.recipes).every(recipe => (value.schemaVersion === 2 || recipe?.recipeVersion === undefined)
      && isBookAudioPackageRecipe(recipe, value.workspace))
    || !unique(value.recipes.map(recipe => recipe.packageId)) || bytes({ schemaVersion: value.schemaVersion, packages: value.recipes }) > 512 * 1024) {
    fail('Invalid Workspace or recipe records in the package companion');
  }
  const owners = value.owners;
  if (!fields(owners, ['cards', 'units', 'segments', 'speakers'])
    || !validTable(owners.cards, 'CARD', MAX_OWNERS, ['kind'])
    || !validTable(owners.units, 'CONTENT_UNIT', MAX_OWNERS, ['cardUid'])
    || !validTable(owners.segments, 'SEGMENT', MAX_OWNERS, ['unitUid'], ['speakerId'])
    || !validTable(owners.speakers, 'SPEAKER', MAX_OWNERS + 16 * 128)) fail('Invalid native owner evidence in the package companion');
  const cards = by(owners.cards, 'uid'), units = by(owners.units, 'uid'), segments = by(owners.segments, 'uid');
  if (owners.cards.some(card => !['paragraph', 'conversation'].includes(card.kind))
    || owners.units.some(unit => !cards.has(unit.cardUid))
    || owners.segments.some(segment => !units.has(segment.unitUid) || (Object.hasOwn(segment, 'speakerId')
      && (!token(segment.speakerId) || cards.get(units.get(segment.unitUid).cardUid).kind !== 'conversation')))) {
    fail('Native owner evidence does not have valid ancestry');
  }
  for (const recipe of value.recipes) for (const exception of recipe.exceptions) {
    const card = cards.get(exception.cardUid), unit = units.get(exception.unitUid), segment = segments.get(exception.segmentUid);
    if ((card && (card.id !== exception.cardId || (exception.speakerId && card.kind !== 'conversation')
      || (exception.representation === 'full' && card.kind !== 'paragraph')))
      || (unit && (unit.id !== exception.unitId || unit.cardUid !== exception.cardUid))
      || (segment && (segment.id !== exception.segmentId || segment.unitUid !== exception.unitUid))) fail('Recipe owner identity conflicts with its source evidence');
  }
  const speakers = by(owners.speakers, 'id');
  for (const recipe of value.recipes.filter(recipe => recipe.recipeVersion === 2)) {
    for (const { selected = [] } of Object.values(recipe.downloadScope ?? {})) for (const { representation, ownerUid } of selected) {
      const card = cards.get(ownerUid);
      const valid = representation === 'main-title' ? ownerUid === value.workspace.uid
        : representation === 'split' ? segments.has(ownerUid)
          : card?.kind === (['scene-heading', 'full-conversation'].includes(representation) ? 'conversation' : 'paragraph');
      if (!valid) fail('A download target has unresolved source ownership.', 'UNRESOLVED_PACKAGE_OWNERS');
    }
    if (recipe.speakers.some(speaker => !speakers.has(speaker.speakerId)) || recipe.exceptions.some(exception => {
      if (!cards.has(exception.cardUid) || exception.speakerId && !speakers.has(exception.speakerId)) return true;
      if (!exception.segmentId) return false;
      const segment = segments.get(exception.segmentUid);
      return !units.has(exception.unitUid) || !segment || (cards.get(exception.cardUid).kind === 'conversation' && !speakers.has(segment.speakerId));
    })) fail('A versioned recipe has unresolved source owners.', 'UNRESOLVED_PACKAGE_OWNERS');
  }
  if (bytes(value) > BOOK_PACKAGE_COMPANION_LIMIT) fail('Recipe companion exceeds 4 MiB. Export fewer packages.', 'PORTABLE_LIMIT');
  return value;
};

export const requireBookPackageWorkspace = (snapshot, scope) => {
  const record = snapshot?.schemaVersion === 2 && snapshot.documents.find(doc => doc.id === scope?.workspaceId
    && doc.uid === scope.workspaceUid && isBookQaWorkspace(doc));
  if (!record) fail('Choose an identified destination Book Workspace', 'INVALID_PORTABLE_SCOPE');
  return resolveTextLibraryDocumentTree(snapshot, record.id);
};

export const buildBookPackageCompanion = (document, selections) => {
  if (!Array.isArray(selections) || !selections.length || selections.length > 16
    || !Array.from(selections).every(selection => fields(selection, ['packageId', 'revision']))
    || !unique(selections.map(value => value.packageId))) fail('Select current package revisions to export');
  const packages = by(readBookAudioPackages(document), 'packageId');
  const recipes = selections.map(({ packageId, revision }) => {
    const recipe = packages.get(packageId);
    if (!recipe || recipe.revision !== revision) fail('A selected package was deleted or changed', 'STALE_AUDIO_PACKAGE');
    return recipe;
  });
  const owners = { cards: new Map(), units: new Map(), segments: new Map(), speakers: new Map() };
  const registry = by(getTextStructuredSpeakerRegistry(document), 'id');
  const addSpeaker = id => {
    const speaker = registry.get(id);
    if (speaker?.uid) owners.speakers.set(id, { id, uid: speaker.uid });
  };
  const addCard = card => owners.cards.set(card.uid, { id: card.id, uid: card.uid, kind: card.blockType });
  const addSegment = (card, unit, segment) => {
    owners.units.set(unit.uid, { id: unit.id, uid: unit.uid, cardUid: card.uid });
    const speakerId = getTextStructuredSegmentSpeakerId(segment);
    addSpeaker(speakerId);
    owners.segments.set(segment.uid, { id: segment.id, uid: segment.uid, unitUid: unit.uid, ...(speakerId ? { speakerId } : {}) });
  };
  for (const recipe of recipes) {
    for (const { selected = [] } of Object.values(recipe.downloadScope ?? {})) for (const { representation, ownerUid } of selected) {
      if (representation === 'main-title') continue;
      if (representation !== 'split') {
        const card = document.blocks.find(card => card.uid === ownerUid && isBookBodyAudioCard(card));
        if (card) addCard(card);
        continue;
      }
      const card = document.blocks.find(card => card.segments.some(segment => segment.uid === ownerUid) && isBookBodyAudioCard(card));
      const unit = card?.units.find(unit => unit.segments.some(segment => segment.uid === ownerUid));
      if (unit) {
        addCard(card);
        addSegment(card, unit, unit.segments.find(segment => segment.uid === ownerUid));
      }
    }
    recipe.speakers.forEach(speaker => addSpeaker(speaker.speakerId));
    for (const exception of recipe.exceptions) {
      addSpeaker(exception.speakerId);
      const card = document.blocks.find(card => card.id === exception.cardId && card.uid === exception.cardUid && isBookBodyAudioCard(card));
      if (!card) continue;
      addCard(card);
      const unit = card.units.find(unit => unit.id === exception.unitId && unit.uid === exception.unitUid);
      if (!unit) continue;
      owners.units.set(unit.uid, { id: unit.id, uid: unit.uid, cardUid: card.uid });
      const segment = unit.segments.find(segment => segment.id === exception.segmentId && segment.uid === exception.segmentUid);
      if (!segment) continue;
      addSegment(card, unit, segment);
    }
  }
  const { id, uid, textLanguage, meaningLanguage } = document;
  return validateBookPackageCompanion({ packageType: BOOK_PACKAGE_COMPANION_TYPE,
    schemaVersion: recipes.some(recipe => recipe.recipeVersion === 2) ? 2 : 1,
    workspace: { id, uid, textLanguage, meaningLanguage }, recipes,
    owners: Object.fromEntries(Object.entries(owners).map(([kind, rows]) => [kind, [...rows.values()]])) });
};

const hasLineage = (record, sourceUid) => {
  const lineage = record.metadata?.prolingoTextPackSource;
  return lineage?.sourceUid === sourceUid || (Array.isArray(lineage?.sourceUids) && lineage.sourceUids.includes(sourceUid));
};

export const remapBookPackageCompanion = (companion, destination) => {
  validateBookPackageCompanion(companion);
  const { workspace, owners } = companion;
  const sameWorkspace = workspace.uid === destination.uid;
  if ((!sameWorkspace && !hasLineage(destination, workspace.uid)) || workspace.textLanguage !== destination.textLanguage
    || workspace.meaningLanguage !== destination.meaningLanguage) {
    fail('Destination must be the source Workspace or a verified Text JSON copy with the same channel languages', 'INVALID_PACKAGE_DESTINATION');
  }
  const match = (rows, evidence, lineage) => {
    if (!evidence) return { reason: 'missing-source-evidence' };
    const matches = rows.filter(row => row.uid && (row.uid === evidence.uid || (!sameWorkspace && lineage(row, evidence.uid))));
    if (matches.length !== 1) return { reason: matches.length ? 'ambiguous' : 'missing-destination-owner' };
    return { value: matches[0] };
  };
  const registry = getTextStructuredSpeakerRegistry(destination);
  const oneToOne = pairs => {
    const byDestination = Map.groupBy(pairs.filter(([, row]) => row.value), ([, row]) => row.value.uid);
    return new Map(pairs.map(([id, row]) => [id, row.value && byDestination.get(row.value.uid).length > 1 ? { reason: 'ambiguous' } : row]));
  };
  const lookup = (map, key) => map.get(key) ?? { reason: 'missing-source-evidence' };
  const speakerMatches = oneToOne(owners.speakers.map(speaker => [speaker.id, match(registry, speaker,
    (record, sourceUid) => record.sourceUids?.includes(sourceUid))]));
  const speakerFor = id => lookup(speakerMatches, id);
  const cardMatches = oneToOne(owners.cards.map(evidence => {
    const card = match(destination.blocks, evidence, hasLineage);
    return [evidence.uid, card.value && (!isBookBodyAudioCard(card.value) || card.value.blockType !== evidence.kind)
      ? { reason: 'incompatible-card' } : card];
  }));
  const unitMatches = oneToOne(owners.units.map(evidence => {
    const card = lookup(cardMatches, evidence.cardUid);
    return [evidence.uid, card.value ? match(card.value.units, evidence, hasLineage) : card];
  }));
  const segmentMatches = oneToOne(owners.segments.map(evidence => {
    const unit = lookup(unitMatches, evidence.unitUid);
    return [evidence.uid, unit.value ? match(unit.value.segments, evidence, hasLineage) : unit];
  }));
  const sourceSegments = by(owners.segments, 'uid');
  const matchSegmentSpeaker = (uid, mapped) => {
    const source = sourceSegments.get(uid);
    const unit = lookup(by(owners.units, 'uid'), source.unitUid);
    const card = owners.cards.find(card => card.uid === unit.cardUid);
    return card?.kind !== 'conversation' || getTextStructuredSegmentSpeakerId(mapped) === speakerFor(source.speakerId).value?.id
      && Boolean(speakerFor(source.speakerId).value);
  };
  return companion.recipes.map(sourceRecipe => {
    const { packageId, revision, speakers, exceptions } = sourceRecipe;
    const recipe = { ...sourceRecipe };
    for (const field of ['packageId', 'workspaceUid', 'revision']) delete recipe[field];
    const unresolved = [];
    if (recipe.downloadScope) recipe.downloadScope = Object.fromEntries(Object.entries(recipe.downloadScope).map(([channel, scope]) => [
      channel, scope.selected === undefined ? scope : { ...scope, selected: scope.selected.flatMap(target => {
        const { representation, ownerUid } = target;
        if (representation === 'main-title') return [{ ...target, ownerUid: destination.uid }];
        const split = representation === 'split';
        const mapped = lookup(split ? segmentMatches : cardMatches, ownerUid);
        if (mapped.value && (!split || matchSegmentSpeaker(ownerUid, mapped.value))) return [{ ...target, ownerUid: mapped.value.uid }];
        unresolved.push({ kind: 'download-target', channel, owner: target, reason: mapped.reason ?? 'speaker-ancestry-mismatch' });
        return [];
      }) }
    ]));
    const remappedSpeakers = speakers.flatMap(speaker => {
      const mapped = speakerFor(speaker.speakerId);
      if (mapped.value) return [{ ...speaker, speakerId: mapped.value.id }];
      unresolved.push({ kind: 'speaker', speakerId: speaker.speakerId, reason: mapped.reason });
      return [];
    });
    const remappedExceptions = exceptions.flatMap((exception, index) => {
      const skip = reason => { unresolved.push({ kind: 'exception', index, owner: exception, reason }); return []; };
      const card = lookup(cardMatches, exception.cardUid);
      if (!card.value) return skip(card.reason);
      const mapped = { ...exception, cardId: card.value.id, cardUid: card.value.uid };
      if (exception.speakerId) {
        const speaker = speakerFor(exception.speakerId);
        if (!speaker.value) return skip(speaker.reason);
        mapped.speakerId = speaker.value.id;
      }
      if (exception.segmentId) {
        const unit = lookup(unitMatches, exception.unitUid);
        if (!unit.value) return skip(unit.reason);
        const source = sourceSegments.get(exception.segmentUid);
        const segment = lookup(segmentMatches, exception.segmentUid);
        if (!segment.value) return skip(segment.reason);
        if (card.value.blockType === 'conversation') {
          const speaker = speakerFor(source.speakerId);
          if (!speaker.value || getTextStructuredSegmentSpeakerId(segment.value) !== speaker.value.id) return skip('speaker-ancestry-mismatch');
        }
        Object.assign(mapped, { unitId: unit.value.id, unitUid: unit.value.uid, segmentId: segment.value.id, segmentUid: segment.value.uid });
      }
      return [mapped];
    });
    return { sourcePackageId: packageId, sourceRevision: revision,
      recipe: { ...recipe, speakers: remappedSpeakers, exceptions: remappedExceptions }, unresolved };
  });
};
