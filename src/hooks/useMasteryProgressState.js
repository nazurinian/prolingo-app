import { useProgressMap } from './useProgressMap.js';
import {
  MASTERY_STORAGE_KEY, loadMasteryStateFromStorage, saveMasteryStateToStorage
} from '../services/progress/masteryPersistenceService.js';

export const useMasteryProgressState = ({ sessionOnly = false } = {}) => {
  const [masteryByVocabId, setMasteryByVocabId] = useProgressMap(
    sessionOnly, MASTERY_STORAGE_KEY, 'masteryByVocabId', loadMasteryStateFromStorage, saveMasteryStateToStorage
  );
  return { masteryByVocabId, setMasteryByVocabId };
};
