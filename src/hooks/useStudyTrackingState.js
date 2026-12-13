import { useProgressMap } from './useProgressMap.js';
import {
  STUDY_TRACKING_STORAGE_KEY, loadStudyTrackingFromStorage, saveStudyTrackingToStorage
} from '../services/progress/studyTrackingPersistenceService.js';

export const useStudyTrackingState = ({ sessionOnly = false } = {}) => {
  const [activityByVocabId, setActivityByVocabId] = useProgressMap(
    sessionOnly, STUDY_TRACKING_STORAGE_KEY, 'activityByVocabId', loadStudyTrackingFromStorage, saveStudyTrackingToStorage
  );
  return { activityByVocabId, setActivityByVocabId };
};
