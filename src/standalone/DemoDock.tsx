import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SIMULATED_SCENARIOS, type SimulatedScenarioId } from '../platform/simulated/scenarios.ts';
import type {
  SimulatedController,
  SimulatedControllerSnapshot,
} from '../platform/simulated/simulated-platform.ts';

interface DemoDockProps {
  readonly controller: SimulatedController;
  readonly scenarioId: SimulatedScenarioId;
  readonly initialOpen?: boolean;
  readonly onSelectScenario: (scenarioId: SimulatedScenarioId) => void;
  readonly onResetScenario: () => void;
}

const SAMPLE_VISIT_CANDIDATES = [
  { url: 'https://tailwindcss.com/docs/theme', title: 'Theme variables - Tailwind CSS' },
  { url: 'https://vitest.dev/guide/', title: 'Getting Started | Vitest' },
  { url: 'https://react.dev/reference/react', title: 'React Reference Overview' },
  { url: 'https://github.com/pulls', title: 'Open Pull Requests · GitHub' },
] as const;

export function DemoDock({
  controller,
  scenarioId,
  initialOpen = false,
  onSelectScenario,
  onResetScenario,
}: DemoDockProps) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [snapshot, setSnapshot] = useState<SimulatedControllerSnapshot>(() =>
    controller.getSnapshot(),
  );
  const [visitCursor, setVisitCursor] = useState(0);

  useEffect(() => {
    setSnapshot(controller.getSnapshot());
    return controller.subscribeController(() => {
      setSnapshot(controller.getSnapshot());
    });
  }, [controller]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (typeof document === 'undefined') {
    return null;
  }

  const activeScenario = SIMULATED_SCENARIOS.find((item) => item.id === scenarioId) ?? {
    id: 'full' as const,
    label: 'Full Workspace',
    description: '',
  };

  const handleSimulateVisit = () => {
    const target = SAMPLE_VISIT_CANDIDATES[visitCursor % SAMPLE_VISIT_CANDIDATES.length];
    if (!target) {
      return;
    }
    setVisitCursor((prev) => prev + 1);
    controller.simulateVisit(target.url, target.title);
  };

  return createPortal(
    <aside
      aria-label="Standalone simulation controls"
      className="fixed bottom-[8px] left-1/2 z-[65] -translate-x-1/2 font-body text-[11px] leading-[15px]"
    >
      {isOpen && (
        <div
          role="dialog"
          aria-label="Standalone Demo Controls"
          className="mb-[6px] flex w-[360px] max-w-[calc(100vw-24px)] flex-col gap-[10px] rounded-[8px] border border-card-border bg-card-bg p-[12px] text-card-text shadow-xl"
        >
          <div className="flex items-center justify-between gap-[8px] border-b border-card-border pb-[6px]">
            <div>
              <div className="font-heading text-[12px] font-semibold text-header-text">
                Standalone Simulation Controls
              </div>
              <div className="text-[10px] text-text-muted">
                Chrome-free preview · Alt+Shift+D to toggle
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close demo controls"
              className="inline-flex h-[20px] w-[20px] cursor-pointer items-center justify-center rounded-[4px] border-0 bg-transparent text-[13px] text-text-muted hover:bg-item-hover-bg hover:text-item-hover-text"
            >
              ×
            </button>
          </div>

          <section className="flex flex-col gap-[4px]">
            <span className="text-[9px] font-semibold tracking-wider text-text-muted uppercase">
              Scenario
            </span>
            <div className="grid grid-cols-2 gap-[4px]">
              {SIMULATED_SCENARIOS.map((scenario) => {
                const isSelected = scenario.id === scenarioId;
                return (
                  <button
                    key={scenario.id}
                    type="button"
                    onClick={() => onSelectScenario(scenario.id)}
                    title={scenario.description}
                    className={`cursor-pointer rounded-[4px] border px-[7px] py-[4px] text-left text-[10px] font-medium transition-colors ${
                      isSelected
                        ? 'border-accent bg-accent text-white'
                        : 'border-card-border bg-page-bg text-card-text hover:border-accent'
                    }`}
                  >
                    {scenario.label}
                  </button>
                );
              })}
            </div>
            <p className="m-0 text-[10px] text-text-muted">{activeScenario.description}</p>
          </section>

          <section className="grid grid-cols-2 gap-[6px]">
            <div className="flex flex-col gap-[3px] rounded-[5px] border border-card-border bg-page-bg p-[6px]">
              <span className="text-[9px] font-semibold tracking-wider text-text-muted uppercase">
                Link Navigation
              </span>
              <div className="flex gap-[3px]">
                <button
                  type="button"
                  onClick={() => controller.setNavigationMode('simulated')}
                  className={`flex-1 cursor-pointer rounded-[3px] border px-[4px] py-[2px] text-[10px] ${
                    snapshot.navigationMode === 'simulated'
                      ? 'border-accent bg-accent text-white'
                      : 'border-card-border bg-card-bg text-card-text'
                  }`}
                >
                  Simulated
                </button>
                <button
                  type="button"
                  onClick={() => controller.setNavigationMode('real')}
                  className={`flex-1 cursor-pointer rounded-[3px] border px-[4px] py-[2px] text-[10px] ${
                    snapshot.navigationMode === 'real'
                      ? 'border-accent bg-accent text-white'
                      : 'border-card-border bg-card-bg text-card-text'
                  }`}
                >
                  Real
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-[3px] rounded-[5px] border border-card-border bg-page-bg p-[6px]">
              <span className="text-[9px] font-semibold tracking-wider text-text-muted uppercase">
                History Permission
              </span>
              <button
                type="button"
                onClick={() => controller.setHistoryPermission(!snapshot.hasHistoryPermission)}
                className={`cursor-pointer rounded-[3px] border px-[6px] py-[2px] text-[10px] font-medium ${
                  snapshot.hasHistoryPermission
                    ? 'border-accent bg-accent text-white'
                    : 'border-card-border bg-card-bg text-card-text'
                }`}
              >
                {snapshot.hasHistoryPermission ? 'Granted (Revoke)' : 'Denied (Grant)'}
              </button>
            </div>
          </section>

          <section className="flex flex-col gap-[4px]">
            <span className="text-[9px] font-semibold tracking-wider text-text-muted uppercase">
              Simulate Chrome Events
            </span>
            <div className="flex flex-wrap gap-[4px]">
              <button
                type="button"
                onClick={() => controller.simulateCloseTab()}
                disabled={snapshot.openTabs.length === 0}
                className="cursor-pointer rounded-[4px] border border-card-border bg-page-bg px-[7px] py-[3px] text-[10px] text-card-text hover:border-accent disabled:cursor-not-allowed disabled:opacity-45"
              >
                Close Open Tab ({snapshot.openTabs.length})
              </button>
              <button
                type="button"
                onClick={handleSimulateVisit}
                className="cursor-pointer rounded-[4px] border border-card-border bg-page-bg px-[7px] py-[3px] text-[10px] text-card-text hover:border-accent"
              >
                + History Visit
              </button>
              <button
                type="button"
                onClick={() => controller.simulateSplitViewPause()}
                className="cursor-pointer rounded-[4px] border border-card-border bg-page-bg px-[7px] py-[3px] text-[10px] text-card-text hover:border-accent"
              >
                Pause Split Pair ({snapshot.pausedSplitPairs.length})
              </button>
            </div>
          </section>

          {snapshot.openTabs.length > 0 && (
            <section className="flex flex-col gap-[3px]">
              <span className="text-[9px] font-semibold tracking-wider text-text-muted uppercase">
                Simulated Open Tabs ({snapshot.openTabs.length})
              </span>
              <ul className="m-0 flex max-h-[82px] list-none flex-col gap-[2px] overflow-y-auto p-0">
                {snapshot.openTabs.map((tab) => (
                  <li
                    key={tab.id}
                    className="flex items-center justify-between gap-[6px] rounded-[3px] bg-page-bg px-[6px] py-[2px] text-[10px]"
                  >
                    <span className="truncate text-card-text" title={tab.url}>
                      {tab.title || tab.url}
                    </span>
                    <button
                      type="button"
                      aria-label={`Close simulated tab ${tab.title || tab.url}`}
                      onClick={() => controller.simulateCloseTab(tab.id)}
                      className="cursor-pointer border-0 bg-transparent px-[3px] text-[11px] text-text-muted hover:text-card-text"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="flex items-center justify-between border-t border-card-border pt-[6px]">
            <span className="text-[10px] text-text-muted">Persisted locally ({scenarioId})</span>
            <button
              type="button"
              onClick={onResetScenario}
              className="cursor-pointer rounded-[4px] border border-card-border bg-page-bg px-[8px] py-[3px] text-[10px] font-medium text-card-text hover:border-accent"
            >
              Reset Scenario
            </button>
          </div>
        </div>
      )}

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="inline-flex cursor-pointer items-center gap-[6px] rounded-full border border-card-border bg-card-bg/95 px-[10px] py-[3px] text-[10px] font-medium text-text-muted shadow-sm backdrop-blur-xs transition-colors hover:border-accent hover:text-card-text"
        >
          <span
            aria-hidden="true"
            className="inline-block h-[6px] w-[6px] rounded-full bg-accent"
          />
          <span>Demo · {activeScenario.label}</span>
          <span aria-hidden="true" className="text-[9px] opacity-70">
            {isOpen ? '▾' : '▴'}
          </span>
        </button>
      </div>
    </aside>,
    document.body,
  );
}
