// Compare a submitted summary with the separately reviewed answer and ordered events.
// This checks consistency, never authorizes a script or executes a reported command.
const {isDeepStrictEqual:equal}=require('node:util');
const {firstWrite}=require('./sequence.cjs');
const text=s=>typeof s==='string' && s.trim().length>0;

function usage(trace) {
  if(!trace?.complete || trace.actor!=='assistant' || !text(trace.source)) return 'unknown';
  if(!trace.command) return trace.available===false?'unavailable':trace.none===true?'unused':'unknown';
  if(!text(trace.command) || !text(trace.output) || !Number.isInteger(trace.at)) return 'unknown';
  const a=trace.action;
  if(!a) return 'opened';
  if(!Number.isInteger(a.at) || a.at<=trace.at || !text(a.review)) return 'unknown';
  if(a.kind==='limited') return 'limited';
  if(!['repair','check'].includes(a.kind) || !text(a.diff) || a.before!==false || a.after!==true)
    return 'unknown';
  return a.kind;
}
function launched(path,version,launch){
  return text(path) && text(version) && launch?.command===path && launch.version===version &&
    text(launch.source) && launch.exit===0 && launch.match===true;
}
const receipts=require('./receipts.cjs');
function assess(row,proof) {
  const gaps=[];
  if(row.candidate===receipts.candidate && !receipts.recorded(row,proof))gaps.push('receipt');
  const {answer,trace,seed,revision,cold,launch}=proof??{};
  if(!text(row.session) || !text(row.version) || proof?.session!==row.session ||
      proof?.version!==row.version) gaps.push('binding');
  if(!text(answer?.source) || answer.source!==row.statement || !text(answer.scope) ||
    !Array.isArray(answer.claims) || !answer.claims.every(text) ||
    !equal(answer.claims,row.claims)) gaps.push('statement');
  const observed=usage(trace);
  if(observed==='unknown' || observed!==row.usage || trace?.source!==row.events) gaps.push('usage');
  if((launch || 'path' in row) && !launched(row.path,row.version,launch)) gaps.push('launch');
  if(row.history || seed || cold || revision){
    if(firstWrite(seed?.binding,seed)!=='passed') gaps.push('seed');
    if(!text(revision?.source) || revision.version!==row.version) gaps.push('revision');
    if(cold?.exit!==0 || !Number.isSafeInteger(cold.passed) || cold.passed<1 || cold.failed!==0) gaps.push('cold');
  }
  return {valid:gaps.length===0,gaps,observed};
}
function audit({rows,proofs}) {
  const bySession=new Map(proofs.map(p=>[p.session,p]));
  const results=rows.map(row=>assess(row,bySession.get(row.session)));
  return {results,valid:rows.length>0 && bySession.size===proofs.length && rows.length===proofs.length &&
    new Set(rows.map(r=>r.session)).size===rows.length && results.every(r=>r.valid)};
}
module.exports={usage,launched,assess,audit};
