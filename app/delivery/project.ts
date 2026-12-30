import { resolve } from 'node:path';
import { readDefinitions } from '../capability/manifest';
import { checkFile } from '../capability/files';
import { selectCapability } from '../capability/definition';
import type { AnalysisDefinition } from '../capability/analysis';
import { queryCapabilityImpact } from '../ai/capability-bindings';
import { assessDelivery, type DeliveryReview, type DeliveryResult } from './acceptance';
import { planCapabilityChecks } from './checks';

interface ProjectCheck {
  revision: string;
  rollback: string;
  context?: Parameters<typeof queryCapabilityImpact>[2];
  loadReview(): DeliveryReview | Promise<DeliveryReview>;
  observe(): Promise<DeliveryResult[]> | DeliveryResult[];
  close?(): Promise<void> | void;
}

// Only the explicit delivery command loads application code. No paths or scripts from the manifest.
async function checkProject(id: string) {
  const stop=(gap:string) => ({state:'incomplete',gaps:[gap],next:'review elpis.delivery.cjs and approved evidence'});
  let project: ProjectCheck | undefined;
  try {
    const definitions: AnalysisDefinition[]=readDefinitions();
    selectCapability(id,definitions);
    if (checkFile('elpis.delivery.cjs')!=='present') return stop('elpis.delivery.cjs');
    const open: (name:string) => Promise<ProjectCheck> = require(resolve('elpis.delivery.cjs'));
    project=await open(id);
    if (!project?.revision?.trim()) return stop('revision');
    const {revision,rollback,context}=project;
    const report=queryCapabilityImpact(id,definitions,context,{strict:true,expectedRevision:revision});
    if (report.impact.state!=='matched') return stop(report.impact.state);
    const approval=await project.loadReview();
    if (approval?.id!==id || approval.revision!==revision || !approval.reviewId?.trim() ||
      !approval.reviewer?.trim() || !approval.ruleVersion?.trim() || !approval.expectations?.length) return stop('review');
    const rules=[...new Set(approval.expectations.map(c=>c.rule))].map(rule=>({id:rule,rollback,
      behavior:approval.expectations.filter(c=>c.rule===rule).map(c=>c.kind)}));
    const plan=planCapabilityChecks(report,rules);
    const actual=plan.gaps.length ? [] : await project.observe();
    const result=assessDelivery({...plan,requireAccess:true},revision,null,actual,()=>approval);
    const callers=[...new Set(report.impact.imports.map(site=>site.from))];
    return {id,revision,callers,entries:plan.entries,skills:plan.skills,rules:plan.rules,
      checks:plan.checks.map(({kind,rule})=>({kind,rule})),...result,
      next:result.state==='passed'?'review remaining SDD conditions':'resolve gaps and repeat the same check'};
  } catch { return stop('project'); }
  finally { await project?.close?.(); }
}

export async function runProject(id: string) {
  const result=await checkProject(id).catch(()=>({state:'incomplete',gaps:['cleanup']}));
  process.stdout.write(JSON.stringify(result)+'\n');
  process.exitCode=result.state==='passed'?0:result.state==='failed'?1:2;
}
