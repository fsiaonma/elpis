import { bindCapability, loadCapabilityDefinition } from '@fsiaonma/elpis/core';

type Caller = {allowed:boolean; runId?:string};
type Profile = {id:number; name:string; skills:string[]; role:string};
const profiles = new Map<number,Profile>();
export const reads: {id:number; runId?:string}[] = [];

export function upload(text:unknown, allowed:boolean) {
  if (!allowed || typeof text !== 'string' || text.length > 8192) throw Error('invalid');
  const [name,...lines] = text.trim().split(/\r?\n/);
  const skills = ['Vue','Python','TypeScript'].filter(s=>lines.some(line=>line.trim()===s));
  if (!/^[\p{L} -]{1,40}$/u.test(name) || !skills.length) throw Error('invalid');
  const id = profiles.size+1;
  const role = skills.includes('Python') ? '数据' : '前端';
  profiles.set(id,{id,name,skills,role});
  return id;
}

export const lookup = bindCapability(loadCapabilityDefinition('resume.read'), {
  parse(input:unknown) {
    const id = (input as {id?:unknown})?.id;
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) throw Error();
    return id;
  },
  authorize(_id:number, caller:Caller) { return caller?.allowed === true; },
  execute(id:number, caller:Caller) {
    reads.push({id,runId:caller.runId});
    return profiles.get(id);
  },
  present({id,name,role,skills}:Profile) { return {id,name,role,skills:[...skills]}; }
});
