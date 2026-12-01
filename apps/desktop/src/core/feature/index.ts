// Main window only: the feature contract and its lifecycle. The shells import features through
// their registries; features import these types to describe themselves.
export {
  type FeatureRuntime,
  type FeatureRuntimeDeps,
  startFeatures,
} from './runtime';
export { startAppFeatures } from './start';
export { type FeatureContext, type FeatureDefinition, supportsGame } from './types';
