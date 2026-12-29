type Person = { id:number; name:string; department:string };
const teams = new Set(['研发']);
const people = new Map<number,Person>();
let next = 0;
export function lookup() {
  return {teams:[...teams],people:[...people.values()].map(p=>({...p}))};
}
export function change(data:any, authorized:boolean) {
  if (authorized !== true) throw Error('forbidden');
  const team = typeof data?.department === 'string' ? data.department.trim() : '';
  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  if (data.op === 'remove' && people.has(data.id)) people.delete(data.id);
  else if (data.op === 'team' && team && team.length <= 20 && !teams.has(team)) teams.add(team);
  else if (data.op === 'removeTeam' && teams.has(team) && ![...people.values()].some(p=>p.department===team)) teams.delete(team);
  else if (name && name.length <= 40 && teams.has(team) && (data.op === 'add' || (data.op === 'edit' && people.has(data.id)))) {
    const id = data.op === 'add' ? ++next : data.id;
    people.set(id,{id,name,department:team});
  } else throw Error('invalid');
  return lookup();
}
