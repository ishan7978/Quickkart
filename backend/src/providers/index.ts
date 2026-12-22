import { OlaProviderAdapter } from './olaAdapter';
import { UberProviderAdapter } from './uberAdapter';
import { ProviderId, RideProviderAdapter } from './types';

export const providerAdapters: Record<ProviderId, RideProviderAdapter> = {
  ola: new OlaProviderAdapter(),
  uber: new UberProviderAdapter()
};

export function getAllProviderAdapters(): RideProviderAdapter[] {
  return Object.values(providerAdapters);
}

export function getProviderStatusSnapshot() {
  return getAllProviderAdapters().map((adapter) => {
    const check = adapter.isConfigured();
    return {
      id: adapter.metadata.id,
      displayName: adapter.metadata.displayName,
      configured: check.configured,
      status: check.configured ? 'configured' : 'unavailable',
      reason: check.reason ?? null,
      officialDocsUrl: adapter.metadata.officialDocsUrl,
      onboardingSummary: adapter.metadata.onboardingSummary,
      policyNotes: adapter.metadata.policyNotes
    };
  });
}

export * from './types';
