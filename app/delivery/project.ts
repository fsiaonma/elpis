import { resolve } from 'node:path';
import { readDefinitions } from '../capability/manifest';
import { checkFile, localCheck, verifyReferences } from '../capability/files';
import { describeCapability, type CapabilityView } from '../capability/definition';
import { inspectImpact, resolveId } from '../capability/impact';
import type { Note } from '../capability/evidence';
import { sourceFile } from '../capability/repomap';
import type { AnalysisDefinition } from '../capability/analysis';
import { queryCapabilityImpact } from '../ai/capability-bindings';
import { assessDelivery, hasAccessPolicy, type DeliveryReview, type DeliveryResult } from './acceptance';
import { discoverDeliveryChanges } from './discover';
import { readDeliveryKnowledge, type DeliveryFact, type KnowledgeQuery } from './knowledge';
import { planCapabilityChecks } from './checks';

interface ProjectCheck {
  revision: string;
  rollback: string;
  handoff?: {role:string; revision:number; history:readonly DeliveryFact[];
    mayRead(fact:DeliveryFact,query:KnowledgeQuery):boolean};
  context?: Parameters<typeof queryCapabilityImpact>[2];
  loadReview(): DeliveryReview | Promise<DeliveryReview>;
  observe(): Promise<DeliveryResult[]> | DeliveryResult[];
  close?(): Promise<void> | void;
}

// Static references identify review candidates. They never grant access or create policy.
function predecessorCandidates(def:AnalysisDefinition, definitions:AnalysisDefinition[]) {
  const sources=def.analysis?.sources ?? [];
  const implementation=def.implementation.split('#')[0];
  const parents=definitions.filter(d=>d.id!==def.id &&
    sources.some(root=>d.implementation.startsWith(root+'/')));
  if (!parents.length) return [];
  const scan=discoverDeliveryChanges(sources,parents,[]);
  return [...new Set(scan.candidate.filter(c=>c.kind==='caller' &&
    (c.file===implementation || def.entries?.includes(c.file))).map(c=>c.name))];
}

function checkHandoff(definitions:AnalysisDefinition[], approval:DeliveryReview,
  handoff:ProjectCheck['handoff'], gaps:string[]) {
  const def=definitions.find(d=>d.id===approval.id)!;
  const required=approval.predecessors ?? [];
  if (predecessorCandidates(def,definitions).some(id=>!required.some(p=>p.capability===id)))
    gaps.push('handoff:unreviewed');
  const refs=[];
  for (const {capability,key,version} of required) {
    if (!handoff || capability===def.id || !definitions.some(d=>d.id===capability)) {
      gaps.push('handoff:missing');
      continue;
    }
    const {role,revision,history,mayRead}=handoff;
    const query={capability,key,keys:[key],role,revision};
    const rows=history.filter(f=>f.capability===capability && f.key===key);
    const requested=rows.find(f=>f.version===version);
    if (rows.filter(f=>f.version===version).length>1) gaps.push('handoff:conflict');
    else if (!requested) gaps.push('handoff:missing');
    else if (!requested.roles.includes(role) || mayRead(requested,query)!==true || requested.status==='withdrawn')
      gaps.push('handoff:revoked');
    else {
      const [active]=readDeliveryKnowledge(query,rows,mayRead).facts;
      if (!active || active.version!==version) {
        gaps.push(requested.until!==undefined && requested.until<=revision || active ? 'handoff:expired':'handoff:unverified');
      } else if (!active.regression?.trim() || !active.checks.every(rule=>
        approval.expectations.some(c=>c.rule===rule && c.kind==='authorization'))) {
        gaps.push('handoff:regression');
      } else refs.push({capability,version,checks:active.checks,regression:active.regression});
    }
  }
  return refs;
}

// Never open an arbitrary path supplied by the caller. Match against the
// declared workspace and direct imports, including as-yet undeclared callers.
function selectWork(query:string, definitions:AnalysisDefinition[]) {
  if(definitions.some(d=>d.id===query)) return query;
  const file=query.replace(/^\.\//,'');
  const byFile=sourceFile.test(file);
  const candidates=definitions.filter(d=>{
    if(d.entries?.includes(file) || d.implementation.split('#')[0]===file) return true;
    const roots=d.analysis?.sources;
    if(!byFile || !roots?.some(dir=>dir==='.' || file.startsWith(dir.replace(/\/$/,'')+'/'))) return false;
    const scan=discoverDeliveryChanges(roots,[d],[]);
    return scan.candidate.some(c=>c.file===file && (c.kind==='caller' || c.kind==='test'));
  });
  if(candidates.length>1) throw Object.assign(new Error(),{code:'AMBIGUOUS_CAPABILITY'});
  if(candidates.length) return candidates[0].id;
  if(byFile || /^[A-Z]+\s+\//.test(file)) throw Object.assign(new Error(),{code:'CAPABILITY_NOT_FOUND'});
  return resolveId(query,definitions);
}

// A handoff describes a tested boundary, never a reusable permission.
function identitySummary(view:CapabilityView, callers:string[], gaps:readonly string[], ruleVersion?:string) {
  const state=gaps.includes('handoff:revoked')?'revoked':ruleVersion?'tested-scope':'unresolved';
  return {
    state,ruleVersion,
    source:checkFile(view.rules)==='present'?view.rules:null,
    affected:[...new Set([...view.entries,...callers])],
    regression:checkFile(view.verify)==='present'?view.verify:null,
    question:'Which trusted subjects may access which objects and fields, for how long?',
    limit:state==='tested-scope'?'only the tested revision and cases; no new grant':
      'synthetic single-user checks only; do not rely on prior access',
    next:'confirm identity, scope and retention with the application owner; rerun the prior denial checks'
  };
}

// Only scan declared source directories. Candidates never replace the approved impact snapshot.
export function developmentPlan(query:string, definitions:AnalysisDefinition[]=readDefinitions()) {
  const id=selectWork(query,definitions);
  const view=describeCapability(id,definitions);
  const notes:Note[]=[];
  const {impact,coverage}=inspectImpact(id,definitions,undefined,true,items=>notes.push(...items));
  const def=definitions.find(d=>d.id===id)!;
  const gaps=new Set<string>(view.gaps);
  if(impact.state!=='matched') gaps.add(impact.state);
  const callers=new Set<string>();
  if(def.analysis?.sources && coverage.rescan==='completed') {
    const scan=discoverDeliveryChanges(def.analysis.sources,[def],[]);
    for(const gap of scan.gaps) gaps.add(gap);
    for(const ref of scan.candidate) if(ref.kind==='caller') callers.add(ref.file);
  } else gaps.add('sources');
  const references=verifyReferences(view).checks;
  for(const [ref,state] of Object.entries(references)) if(state!=='present') gaps.add(ref+':'+state);
  if(!view.entries.length || coverage.scan?.uncoveredEntries) gaps.add('entry:missing');
  if(!callers.size) gaps.add('caller:missing');
  const file=query.replace(/^\.\//,'');
  if(callers.has(file) && !view.entries.includes(file)) gaps.add('entry:undeclared');
  const candidates=coverage.rescan==='completed' ? predecessorCandidates(def,definitions) : [];
  gaps.add(candidates.length?'handoff:unreviewed':'handoff:unverified');
  const handoff={state:'unverified',candidates,
    next:'confirm current policy, identity limits and prior denial tests with the application owner'};
  const local=localCheck(view);
  // Only current citations, never the text of a stale snapshot. A matching
  // public title links a candidate test, not an assertion about its semantics.
  const regressions=notes.filter(n=>n.category==='business_rule').map(({title,line})=>{
    const tests=notes.filter(n=>n.category==='business_scenario' && n.title===title);
    return {rule:title,source:view.rules,line,callers:[...callers],test:local.test,
      state:tests.length?'review-linked-check':'no-linked-check',
      testLines:tests.map(t=>t.line),command:local.command};
  });
  let guidance;
  try {
    const {state,next}=require('../../starter/skills.cjs').inspectDev();
    guidance={state,next};
  } catch { guidance={state:'unavailable',next:'review local Skill files safely'}; }
  return {id,entries:view.entries,references,regressions,handoff,guidance,
    identity:identitySummary(view,[...callers],[...gaps]),acceptance:'not-run',access:{state:'unverified',rules:view.rules,
    review:['trusted subject','object scope','allowed fields','retention','denied reads, writes and notifications']},
    impact:impact.state,candidateCallers:[...callers],
    limits:coverage.limits,gaps:[...gaps],local,
    next:'review candidate callers and local tests, obtain authorization, rerun the regression before formal review'};
}

// Only the explicit delivery command loads application code. No paths or scripts from the manifest.
async function checkProject(id: string) {
  const stop=(gap:string) => ({state:'incomplete',gaps:[gap],next:'review elpis.delivery.cjs and approved evidence'});
  let project: ProjectCheck | undefined;
  try {
    const definitions: AnalysisDefinition[]=readDefinitions();
    const view=describeCapability(id,definitions);
    if (checkFile('elpis.delivery.cjs')!=='present') return {
      ...stop('elpis.delivery.cjs'),local:localCheck(view),development:developmentPlan(id,definitions),
      next:'review existing tests and independent business evidence, formal delivery unavailable'
    };
    const open: (name:string) => Promise<ProjectCheck> = require(resolve('elpis.delivery.cjs'));
    project=await open(id);
    if (!project?.revision?.trim()) return stop('revision');
    const {revision,rollback,context}=project;
    const report=queryCapabilityImpact(id,definitions,context,{strict:true,expectedRevision:revision});
    if (report.impact.state!=='matched') return {
      ...stop(report.impact.state),development:developmentPlan(id,definitions)
    };
    const approval=await project.loadReview();
    if (approval?.id!==id || approval.revision!==revision || !approval.reviewId?.trim() ||
      !approval.reviewer?.trim() || !approval.ruleVersion?.trim() || !approval.expectations?.length) return stop('review');
    const rules=[...new Set(approval.expectations.map(c=>c.rule))].map(rule=>({id:rule,rollback,
      behavior:approval.expectations.filter(c=>c.rule===rule).map(c=>c.kind)}));
    for (const rule of rules) {
      const access=approval.expectations.filter(c=>c.rule===rule.id && c.kind==='authorization');
      if(access.length!==1 || !hasAccessPolicy(access[0].value)) {
        return {...stop('access:policy'),identity:identitySummary(view,[],[]),next:'confirm subjects, objects, fields and denied effects before observing'};
      }
    }
    const plan=planCapabilityChecks(report,rules);
    const linked=checkHandoff(definitions,approval,project.handoff,plan.gaps);
    const actual=plan.gaps.length ? [] : await project.observe();
    const predecessors=linked.map(({regression,...ref})=>{
      if (!ref.checks.every(rule=>actual.some(check=>check.rule===rule && check.kind==='authorization' &&
        check.regression===regression && check.count>0))) plan.gaps.push('handoff:regression');
      return ref;
    });
    const result=assessDelivery({...plan,requireAccess:true},revision,null,actual,()=>approval);
    const callers=[...new Set(report.impact.imports.map(site=>site.from))];
    return {id,revision,callers,predecessors,
      identity:identitySummary(view,callers,plan.gaps,result.state==='passed'?approval.ruleVersion:undefined),
      entries:plan.entries,skills:plan.skills,rules:plan.rules,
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
