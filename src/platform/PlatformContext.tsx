import { createContext, type ReactNode, useContext } from 'react';
import type { AppPlatform } from './types.ts';

const PlatformContext = createContext<AppPlatform | null>(null);

export interface PlatformProviderProps {
  readonly platform: AppPlatform;
  readonly children: ReactNode;
}

export function PlatformProvider({ platform, children }: PlatformProviderProps) {
  return <PlatformContext.Provider value={platform}>{children}</PlatformContext.Provider>;
}

export function usePlatform(): AppPlatform {
  const platform = useContext(PlatformContext);
  if (!platform) {
    throw new Error('usePlatform must be used within a <PlatformProvider>.');
  }
  return platform;
}
