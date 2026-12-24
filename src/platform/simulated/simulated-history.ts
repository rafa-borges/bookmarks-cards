import type {
  HistoryItemRecord,
  HistoryProvider,
  HistoryQuery,
  HistoryVisitRecord,
  Unsubscribe,
} from '../types.ts';
import type { SimulatedRuntimeContext } from './simulated-state.ts';

export function createSimulatedHistoryProvider(ctx: SimulatedRuntimeContext): HistoryProvider {
  return {
    isAvailable: true,

    async hasPermission(): Promise<boolean> {
      return ctx.getState().hasHistoryPermission;
    },

    requestPermission(): Promise<boolean> {
      ctx.getState().hasHistoryPermission = true;
      ctx.persistState();
      for (const listener of ctx.permissionListeners) {
        listener(true);
      }
      ctx.emitAction(
        'permission-change',
        'History permission granted',
        'Simulated Chrome history access enabled',
      );
      return Promise.resolve(true);
    },

    async revokePermission(): Promise<boolean> {
      ctx.getState().hasHistoryPermission = false;
      ctx.persistState();
      for (const listener of ctx.permissionListeners) {
        listener(false);
      }
      ctx.emitAction(
        'permission-change',
        'History permission revoked',
        'Simulated Chrome history access disabled',
      );
      return true;
    },

    subscribePermission(listener: (granted: boolean) => void): Unsubscribe {
      ctx.permissionListeners.add(listener);
      return () => {
        ctx.permissionListeners.delete(listener);
      };
    },

    async search(query: HistoryQuery): Promise<HistoryItemRecord[]> {
      const state = ctx.getState();
      if (!state.hasHistoryPermission) {
        return [];
      }
      const needle = query.text.trim().toLowerCase();
      const startTime = query.startTime ?? 0;
      const maxResults = query.maxResults ?? 1000;

      return state.history
        .filter((item) => {
          if (item.lastVisitTime < startTime) {
            return false;
          }
          if (!needle) {
            return true;
          }
          return (
            item.title.toLowerCase().includes(needle) || item.url.toLowerCase().includes(needle)
          );
        })
        .slice(0, maxResults)
        .map((item) => ({
          id: item.id,
          url: item.url,
          title: item.title,
          visitCount: item.visitCount,
          typedCount: item.typedCount,
          lastVisitTime: item.lastVisitTime,
        }));
    },

    async getVisits(url: string): Promise<HistoryVisitRecord[]> {
      const state = ctx.getState();
      if (!state.hasHistoryPermission) {
        return [];
      }
      const match = state.history.find((item) => item.url === url);
      if (!match) {
        return [];
      }
      return match.visitTimes.map((visitTime) => ({ visitTime }));
    },

    subscribeHistory(listener: () => void): Unsubscribe {
      ctx.historyListeners.add(listener);
      return () => {
        ctx.historyListeners.delete(listener);
      };
    },
  };
}
