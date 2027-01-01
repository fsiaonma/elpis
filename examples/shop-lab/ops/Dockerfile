FROM node:22-bookworm
WORKDIR /opt
COPY node_modules /opt/node_modules
COPY app /opt/app
USER 65534:65534
ENV HOME=/tmp
HEALTHCHECK --start-period=3s --interval=2s --timeout=3s --retries=6 CMD ["node","-e","fetch('http://127.0.0.1:8095/version').then(async r=>process.exit(r.ok && (await r.text()).length===64 ? 0:1))"]
ENTRYPOINT ["node","-e","const fs=require('fs');fs.cpSync('/opt/app','/tmp/app',{recursive:true});fs.symlinkSync('/opt/node_modules','/tmp/app/node_modules','dir');process.chdir('/tmp/app');require('/tmp/app/worker.js')"]
