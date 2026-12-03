import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Analytics } from './tracker';

const AnalyticsContext = createContext<Analytics | null>(null);

export function AnalyticsProvider({ value, children }: { value: Analytics; children?: ReactNode }) {
  return createElement(AnalyticsContext.Provider, { value }, children);
}

/**
 * Returns a ref for the module's root element. Clicks on `data-matomo-*` elements
 * inside it are sent to the instance of the nearest AnalyticsProvider.
 */
export function useTrackEvents(): (element: Element | null) => void {
  const analytics = useAnalytics();
  const [root, setRoot] = useState<Element | null>(null);
  useEffect(() => (root ? analytics.trackEvents(root) : undefined), [analytics, root]);
  return setRoot;
}

/** Returns the instance of the nearest AnalyticsProvider */
export function useAnalytics(): Analytics {
  const analytics = useContext(AnalyticsContext);
  if (!analytics) throw new Error('useAnalytics must be used inside <AnalyticsProvider>');
  return analytics;
}
