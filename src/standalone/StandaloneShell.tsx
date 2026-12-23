import { useCallback, useEffect, useMemo, useState } from 'react';
import App from '../entrypoints/newtab/App.tsx';
import { initFontSync } from '../hooks/useFont.ts';
import { initThemeSync } from '../hooks/useTheme.ts';
import { PlatformProvider } from '../platform/PlatformContext.tsx';
import {
  isSimulatedScenarioId,
  type SimulatedScenarioId,
} from '../platform/simulated/scenarios.ts';
import {
  createSimulatedPlatform,
  type SimulatedNavigationMode,
} from '../platform/simulated/simulated-platform.ts';
import { ActionToast } from './ActionToast.tsx';
import { DemoDock } from './DemoDock.tsx';

export interface StandaloneQueryConfig {
  readonly scenario: SimulatedScenarioId;
  readonly historyPermission?: boolean;
  readonly navigationMode: SimulatedNavigationMode;
  readonly dockOpen: boolean;
}

export function parseStandaloneQuery(search: string): StandaloneQueryConfig {
  const params = new URLSearchParams(search);
  const rawScenario = params.get('scenario');
  const scenario: SimulatedScenarioId = isSimulatedScenarioId(rawScenario) ? rawScenario : 'full';

  const rawHistory = params.get('history');
  const historyPermission =
    rawHistory === 'granted' ? true : rawHistory === 'denied' ? false : undefined;

  const rawNav = params.get('nav');
  const navigationMode: SimulatedNavigationMode = rawNav === 'real' ? 'real' : 'simulated';

  const dockOpen = params.get('dock') === 'open';

  return {
    scenario,
    historyPermission,
    navigationMode,
    dockOpen,
  };
}

interface StandaloneShellProps {
  readonly version: string;
}

export function StandaloneShell({ version }: StandaloneShellProps) {
  const initialConfig = useMemo(() => parseStandaloneQuery(window.location.search), []);
  const [scenarioId, setScenarioId] = useState<SimulatedScenarioId>(initialConfig.scenario);
  const [historyOverride, setHistoryOverride] = useState<boolean | undefined>(
    initialConfig.historyPermission,
  );
  const [instanceVersion, setInstanceVersion] = useState(0);

  const bundle = useMemo(() => {
    void instanceVersion;
    return createSimulatedPlatform({
      scenario: scenarioId,
      persistence: 'localStorage',
      navigationMode: initialConfig.navigationMode,
      hasHistoryPermission: historyOverride,
    });
  }, [scenarioId, historyOverride, initialConfig.navigationMode, instanceVersion]);

  useEffect(() => {
    initThemeSync(bundle.platform.storage);
    initFontSync(bundle.platform.storage);
  }, [bundle]);

  const handleSelectScenario = useCallback((nextScenario: SimulatedScenarioId) => {
    setScenarioId(nextScenario);
    setHistoryOverride(undefined);

    const url = new URL(window.location.href);
    url.searchParams.set('scenario', nextScenario);
    url.searchParams.delete('history');
    window.history.replaceState({}, '', url);
  }, []);

  const handleResetScenario = useCallback(() => {
    bundle.controller.resetScenario();
    setInstanceVersion((prev) => prev + 1);
  }, [bundle]);

  return (
    <>
      <PlatformProvider key={`${scenarioId}-${instanceVersion}`} platform={bundle.platform}>
        <App version={version} />
      </PlatformProvider>
      <ActionToast controller={bundle.controller} />
      <DemoDock
        controller={bundle.controller}
        scenarioId={scenarioId}
        initialOpen={initialConfig.dockOpen}
        onSelectScenario={handleSelectScenario}
        onResetScenario={handleResetScenario}
      />
    </>
  );
}
