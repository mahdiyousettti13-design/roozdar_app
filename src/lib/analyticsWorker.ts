import AnalyticsWorker from '../workers/analytics.worker?worker';
import {
  AchievementEvalPayload,
  AchievementEvalResult,
  GrowthAnalyticsPayload,
  GrowthAnalyticsResult,
  HistoryIndexPayload,
  HistoryIndexResult,
  ObstaclesAnalysisPayload,
  ObstaclesAnalysisResult,
  WorkerResponse,
  computeAchievementEvalSync,
  computeGrowthAnalyticsSync,
  computeHistoryIndexSync,
  computeObstaclesAnalysisSync,
} from '../workers/analytics.worker';

export type {
  AchievementEvalPayload,
  AchievementEvalResult,
  GrowthAnalyticsPayload,
  GrowthAnalyticsResult,
  HistoryIndexPayload,
  HistoryIndexResult,
  HistorySearchMatchInfo,
  MissedEntryResult,
  ObstaclesAnalysisPayload,
  ObstaclesAnalysisResult,
} from '../workers/analytics.worker';

interface PendingJob {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
}

let workerInstance: Worker | null = null;
let workerFailed = false;
let nextRequestId = 1;
const pendingJobs = new Map<number, PendingJob>();

function getWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (workerInstance) return workerInstance;
  try {
    const w = new AnalyticsWorker();
    w.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      const pending = pendingJobs.get(msg.id);
      if (!pending) return;
      pendingJobs.delete(msg.id);
      if (msg.ok) {
        pending.resolve(msg.result);
      } else {
        pending.reject(new Error(msg.error));
      }
    };
    w.onerror = () => {
      workerFailed = true;
      workerInstance?.terminate();
      workerInstance = null;
      for (const job of pendingJobs.values()) {
        job.reject(new Error('Analytics worker terminated'));
      }
      pendingJobs.clear();
    };
    workerInstance = w;
    return w;
  } catch {
    workerFailed = true;
    return null;
  }
}

async function runWorkerTask<TPayload, TResult>(
  type: 'GROWTH_ANALYTICS' | 'HISTORY_INDEX' | 'OBSTACLES_ANALYSIS' | 'EVALUATE_ACHIEVEMENTS',
  payload: TPayload,
  fallbackSync: (p: TPayload) => TResult
): Promise<TResult> {
  const w = getWorker();
  if (!w) {
    return fallbackSync(payload);
  }
  const id = nextRequestId++;
  try {
    return await new Promise<TResult>((resolve, reject) => {
      pendingJobs.set(id, {
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      w.postMessage({id, type, payload});
    });
  } catch {
    pendingJobs.delete(id);
    return fallbackSync(payload);
  }
}

export function runGrowthAnalyticsWorker(
  payload: GrowthAnalyticsPayload
): Promise<GrowthAnalyticsResult> {
  return runWorkerTask('GROWTH_ANALYTICS', payload, computeGrowthAnalyticsSync);
}

export function runHistoryIndexWorker(
  payload: HistoryIndexPayload
): Promise<HistoryIndexResult> {
  return runWorkerTask('HISTORY_INDEX', payload, computeHistoryIndexSync);
}

export function runObstaclesAnalysisWorker(
  payload: ObstaclesAnalysisPayload
): Promise<ObstaclesAnalysisResult> {
  return runWorkerTask('OBSTACLES_ANALYSIS', payload, computeObstaclesAnalysisSync);
}

export function runAchievementEvalWorker(
  payload: AchievementEvalPayload
): Promise<AchievementEvalResult> {
  return runWorkerTask('EVALUATE_ACHIEVEMENTS', payload, computeAchievementEvalSync);
}
