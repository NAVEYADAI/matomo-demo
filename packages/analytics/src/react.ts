import { createContext, createElement, useContext, type ReactNode } from 'react';
import type { Analytics } from './tracker';

const AnalyticsContext = createContext<Analytics | null>(null);

export function AnalyticsProvider({ value, children }: { value: Analytics; children?: ReactNode }) {
  return createElement(AnalyticsContext.Provider, { value }, children);
}

/** Returns the instance of the nearest AnalyticsProvider */
export function useAnalytics(): Analytics {
  const analytics = useContext(AnalyticsContext);
  if (!analytics) throw new Error('useAnalytics must be used inside <AnalyticsProvider>');
  return analytics;
}
