import { type RenderOptions, render } from '@testing-library/react';
import { type ComponentType, createElement, type ReactElement, type ReactNode } from 'react';
import { PlatformProvider } from '../platform/PlatformContext.tsx';
import {
  type CreateSimulatedPlatformOptions,
  createSimulatedPlatform,
  type SimulatedPlatformBundle,
} from '../platform/simulated/simulated-platform.ts';
import type { AppPlatform } from '../platform/types.ts';

export interface CreateTestPlatformOptions extends CreateSimulatedPlatformOptions {
  readonly overrides?: Partial<AppPlatform>;
}

export function createTestPlatform(
  options: CreateTestPlatformOptions = {},
): SimulatedPlatformBundle {
  const { overrides, ...simOptions } = options;
  const bundle = createSimulatedPlatform({
    persistence: 'memory',
    ...simOptions,
  });

  if (!overrides) {
    return bundle;
  }

  return {
    platform: {
      ...bundle.platform,
      ...overrides,
    },
    controller: bundle.controller,
  };
}

export function createPlatformWrapper(
  platform: AppPlatform,
): ComponentType<{ readonly children: ReactNode }> {
  const wrapper = ({ children }: { readonly children: ReactNode }) =>
    createElement(PlatformProvider, { platform, children });
  return wrapper;
}

export function renderWithPlatform(
  ui: ReactElement,
  platform: AppPlatform,
  options?: Omit<RenderOptions, 'wrapper'>,
) {
  return render(ui, {
    wrapper: createPlatformWrapper(platform),
    ...options,
  });
}
