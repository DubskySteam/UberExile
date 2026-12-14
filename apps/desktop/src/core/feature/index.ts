// Main window only: the feature contract and its lifecycle. The shells import features through
// their registries; features import these types to describe themselves.
export {
  type FeatureFailure,
  type FeatureRuntime,
  type FeatureRuntimeDeps,
  startFeatures,
} from './runtime';
export { startAppFeatures, useFeatureFailures } from './start';
export {
  FEATURE_GROUPS,
  type FeatureContext,
  type FeatureDefinition,
  type FeatureGroup,
  supportsGame,
} from './types';
