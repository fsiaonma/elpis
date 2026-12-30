import { capture, historical, type LocalInspection } from './local';
import { isDeepStrictEqual } from 'node:util';
import { readDeliveryRun, type DeliverySource } from './run';

export interface IncidentScope {
  source: DeliverySource;
  entry: string;
  /** Independent, authorized projection. Return null when facts are not comparable. */
  answer?: (runId: string) => Promise<{actual:unknown; expected:unknown} | null>;
}

/** Expose only the returned function to the development tool. The application binds the scope. */
export function createDeliveryInspector(resolve:
  ((requestId: string) => IncidentScope | null | Promise<IncidentScope | null>) |
  (Omit<IncidentScope,'source'> & {source: Omit<DeliverySource,'requestId'>}), local?: LocalInspection) {
  async function inspect(requestId: string) {
    const blocked = (reason: string) => {
      const next = reason==='connection' ? 'stop and obtain permission for the local authorization service' :
        reason==='denied' ? 'ask the application owner to review authorization before retrying' :
        reason==='version' ? 'verify the expected deployment revision with the application owner' :
        'check the authorization service and approved evidence with the owner; do not replay';
      return {finding:'blocked', reason, next};
    };
    if (local?.connection==='forbidden') return blocked('connection');
    try {
      if (typeof requestId !== 'string' || !requestId.trim()) return blocked('request');
      let scope = typeof resolve === 'function' ? await resolve(requestId)
        : {...resolve, source:{...resolve.source, requestId}};
      if (!scope || scope.source.requestId !== requestId || !scope.entry?.trim()) return blocked('scope');
      if (local?.mode === 'inspect') scope = historical(scope,local);
      const recording = local?.mode === 'record' ? capture(scope,local) : undefined;
      const run = await readDeliveryRun(recording?.live ?? scope.source);
      if (['observed','wrong-skill','wrong-capability','not-dispatched'].includes(run.state)) recording?.save();
      if (run.state === 'wrong-capability' || run.state === 'wrong-skill' || run.state === 'not-dispatched') {
        return {finding:'dispatch', requestId, run:run.run, reason:run.state, next:'check capability bindings and recorded steps'};
      }
      if (run.state !== 'observed') return blocked(run.state);
      if (run.entry !== scope.entry) return {finding:'route',run,next:'check the registered entry'};
      if (run.outcome === 'forbidden') return {finding:'refused',run,next:'verify access and zero effects'};
      if (run.outcome === 'failed' || ('dispatch' in run &&
          (run.dispatch === 'failed' || run.execution !== 'completed'))) {
        return {finding:run.channel,run,next:'check the failed operation and side effects'};
      }
      if ('runId' in run) {
        const pair = await scope.answer?.(run.runId);
        if (pair?.actual === undefined || pair.expected === undefined) return blocked('answer');
        if (!isDeepStrictEqual(pair.actual,pair.expected)) return {finding:'answer',run,next:'replay reviewed answer check'};
      }
      return {finding:'no-fault-observed',run,next:'verify business rules separately'};
    } catch {
      return blocked('unavailable');
    }
  }
  return async (requestId: string) => {
    const report = await inspect(requestId);
    return local?.mode === 'inspect' ? {...report,history:true} : report;
  };
}
