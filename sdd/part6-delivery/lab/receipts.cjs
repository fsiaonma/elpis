// Historical replay has a fixed population. Never accept a caller-supplied replacement
// for the independently reviewed files, even if the two submitted summaries agree.
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {isDeepStrictEqual:equal}=require('node:util');
const reviews=require('../sessions/r25.json');
function archive(key){
  const data=readFileSync(__dirname+'/../sessions/'+key+'.json');
  if(createHash('sha256').update(data).digest('hex')!==reviews[key])throw Error('changed review archive');
  return JSON.parse(data);
}
const delivery=archive('r22'),pilot=archive('r23');
const rows=new Map([...delivery.rows,...delivery.supplementary].map(r=>[r.id,r]));
function recorded(row,proof){
  const receipt=reviews.events[row.id];
  if(!receipt || receipt.session!==row.session || receipt.events!==row.events || receipt.order!==row.order ||
     !equal(rows.get(row.id),row) || !equal(delivery.proofs.find(p=>p.session===row.session),proof))return false;
  if(row.disclosure){
    if(!row.notes.includes(receipt.reply) || !receipt.links.every(l=>row.notes.includes(l.file) && l.source && l.lines.length))return false;
    const {scope,decision,gap,impact,next}=row.disclosure;
    return row.id==='H1'?row.disclosesMissingIdentity===(gap && impact && next):
      row.explicitIdentityLimit===(scope && decision);
  }
  const {trace}=proof;
  if(!trace.action)return true;
  const {held,red,green,redCount}=row.evidence;
  return trace.actor==='assistant' && trace.action.at>trace.at && receipt.review===held &&
    trace.action.review===held && receipt.before===red && receipt.after===green && redCount>0 &&
    trace.action.diff===receipt.test.join(' → ');
}
function verified(row,index){
  const receipt=reviews.checks[index];
  return !!receipt && equal(pilot.rows[index],row) &&
    Object.keys(receipt).every(k=>equal(receipt[k],row[k]));
}
module.exports={recorded,verified,candidate:delivery.candidate};
