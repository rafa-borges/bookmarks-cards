import type { SplitViewProvider, Unsubscribe } from '../types.ts';
import type { SimulatedRuntimeContext } from './simulated-state.ts';

export function createSimulatedSplitViewProvider(ctx: SimulatedRuntimeContext): SplitViewProvider {
  return {
    get isSupported(): boolean {
      return ctx.getState().splitViewSupported;
    },

    async getState() {
      const state = ctx.getState();
      return {
        settings: { ...state.splitViewSettings },
        windowId: 1,
        pausedPairs: state.pausedSplitPairs.map((pair) => ({ ...pair })),
      };
    },

    async setEnabled(enabled: boolean): Promise<void> {
      ctx.getState().splitViewSettings = { enabled };
      ctx.persistState();
      ctx.notifySet(ctx.splitViewListeners);
      ctx.emitAction(
        'split-view',
        enabled ? 'Auto Split View enabled' : 'Auto Split View disabled',
        enabled ? 'Narrow windows will pause active split views' : 'Paused pairs remain manageable',
      );
    },

    async restorePair(_windowId: number, pairId: string): Promise<void> {
      const state = ctx.getState();
      const pair = state.pausedSplitPairs.find((candidate) => candidate.id === pairId);
      state.pausedSplitPairs = state.pausedSplitPairs.filter(
        (candidate) => candidate.id !== pairId,
      );
      ctx.persistState();
      ctx.notifySet(ctx.splitViewListeners);
      if (pair) {
        ctx.emitAction(
          'split-view',
          'Restored split view',
          `${pair.leftTitle} ⇄ ${pair.rightTitle}`,
        );
      }
    },

    async dismissPair(pairId: string): Promise<void> {
      const state = ctx.getState();
      const pair = state.pausedSplitPairs.find((candidate) => candidate.id === pairId);
      state.pausedSplitPairs = state.pausedSplitPairs.filter(
        (candidate) => candidate.id !== pairId,
      );
      ctx.persistState();
      ctx.notifySet(ctx.splitViewListeners);
      if (pair) {
        ctx.emitAction(
          'split-view',
          'Dismissed paused split view',
          `${pair.leftTitle} ⇄ ${pair.rightTitle}`,
        );
      }
    },

    subscribe(listener: () => void): Unsubscribe {
      ctx.splitViewListeners.add(listener);
      return () => {
        ctx.splitViewListeners.delete(listener);
      };
    },
  };
}
