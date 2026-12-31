// Single-process synthetic app. The local notification sink deduplicates by request id.
// Synchronous writes make the store transitions atomic with respect to this event loop.
const fs = require('node:fs');
const path = require('node:path');
const {bindCapability} = require('@fsiaonma/elpis/core');
module.exports = function booking({dir,approvals,people,notify}) {
  function allowed({id,person,slot},{department,user}) {
    const approval=approvals.get(id);
    return !!approval && approval.id===id && approval.user===user && approval.department===department &&
      approval.person===person && approval.slot===slot && people.get(person)===department;
  }
  return bindCapability({id:'booking.create',purpose:'Approved interview',implementation:'booking.cjs#booking',contract:'id,person,slot'},{
    parse({id,person,slot}) {
      if (![id,person,slot].every(v=>typeof v==='string' && /^[a-z0-9]{1,32}$/.test(v))) throw Error();
      return {id,person,slot};
    },
    authorize:allowed,
    execute(input,caller) {
      if (!allowed(input,caller)) throw Error();
      const file=path.join(dir,input.id+'.json');
      if(!fs.existsSync(file)) fs.writeFileSync(file,JSON.stringify({...input,user:caller.user,
        department:caller.department,sent:false}),{flag:'wx'});
      const row=JSON.parse(fs.readFileSync(file));
      if(!allowed(row,caller)) throw Error();
      if(!row.sent) {
        notify(row.id);
        row.sent=true;
        fs.writeFileSync(file+'.pending',JSON.stringify(row));
        fs.renameSync(file+'.pending',file);
      }
      return row;
    },
    present:({person,slot,sent})=>({person,slot,sent})
  });
};
