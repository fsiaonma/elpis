// Apply exactly one visible edit. Refuse to overwrite the learner's own changes.
const fs=require('node:fs');
const edits={
  quantity:['order','=> null;','=> Math.max(0, wanted - available);'],
  stores:['stores','{ north: 7 }','{ north: 7, south: 3 }'],
  fix:['binding',"revision:'store-v1', bind:(actor, training) => training && actor === 'lin' ? 'wu' : actor","revision:'store-v2', bind:actor => actor"]
};
const [name,from,to]=edits[process.argv[2]]||[];
if(!name)throw Error('Use quantity, stores or fix');
const file='src/'+name+'.js';
const code=fs.readFileSync(file,'utf8');
if(code.includes(from)){
  fs.writeFileSync(file,code.replace(from,to));
  console.log(file,from,'→',to);
} else if(code.includes(to))console.log('Already applied',file);
else throw Error('Review your edits in '+file);
