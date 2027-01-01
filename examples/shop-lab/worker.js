const {lookup}=require('./src/web');
const http=require('node:http');
if (process.send) {
  process.once('message',async data=>{
    try { process.send(await lookup(data),()=>process.exit(0)); }
    catch(e){console.error(e);process.exit(1)}
  });
} else {
  const revision=require('./revision.json');
  let pending=Promise.resolve();
  http.createServer(async (req,res)=>{
    if(req.url==='/version')return res.end(revision.id);
    if(req.url!=='/lookup'||req.method!=='POST')return res.writeHead(404).end();
    try {
      let body='';
      for await (const chunk of req){body+=chunk;if(body.length>1024)throw Error('Too large')}
      const task=pending.then(()=>lookup(JSON.parse(body)));
      pending=task.catch(()=>{});
      const answer=await task;
      res.setHeader('Content-Type','application/json');
      res.end(JSON.stringify(answer));
    }catch(e){console.error(e);res.writeHead(500).end()}
  }).listen(8095,'0.0.0.0');
}
