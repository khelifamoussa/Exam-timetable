const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mkdtempSync,readFileSync,rmSync,writeFileSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {resolve,join,delimiter}=require('node:path');
const {spawnSync}=require('node:child_process');

const service=resolve(__dirname,'../python-mastery-exam/server/judge/service.mjs');
const dockerFixture=`#!/usr/bin/env node
const fs=require('node:fs');
const args=process.argv.slice(2);
const config=JSON.parse(process.env.PME_FIXTURE);
const log=process.env.PME_FIXTURE_LOG;
fs.appendFileSync(log,JSON.stringify(args)+'\\n');
if (args[1]==='info') console.log(JSON.stringify(config.info));
if (args[1]==='create') fs.writeFileSync(log+'.marker',args.at(-1));
if (args[1]==='start') {
  const input=fs.readFileSync(0,'utf8').trim();
  process.stderr.write(fs.readFileSync(log+'.marker','utf8'));
  console.log(JSON.stringify({...config.probe,input}));
}
`;

test('judge preflight checks the dedicated socket and rejects unenforced limits', {skip:process.platform!=='linux'},()=>{
  const dir=mkdtempSync(join(tmpdir(),'pme-judge-test-'));
  try {
    writeFileSync(join(dir,'docker'),dockerFixture,{mode:0o700});
    const info={SecurityOptions:['name=rootless'],CgroupVersion:'2',CgroupDriver:'systemd'};
    const probe={uid:65534,interfaces:['lo'],readonly:true,capabilities:0,no_new_privileges:1,version:'3.12.12',
      'cpu.max':'50000 100000','memory.max':'100663296','memory.swap.max':'0','pids.max':'16'};
    const socket=join(dir,'docker.sock');
    const run=(name,fixture,args=['--check'])=>{
      const log=join(dir,name);
      const result=spawnSync(process.execPath,[service,...args],{
        encoding:'utf8',timeout:6000,env:{...process.env,PATH:dir+delimiter+process.env.PATH,
          PME_DOCKER_SOCKET:socket,PME_FIXTURE:JSON.stringify(fixture),PME_FIXTURE_LOG:log,
          SUPABASE_URL:'https://staging.example.test',SUPABASE_SERVICE_ROLE_KEY:'test-only',PME_JUDGE_TOKEN:'test-only-'.repeat(4)},
      });
      return {...result,commands:readFileSync(log,'utf8').trim().split('\n').map(line=>JSON.parse(line))};
    };
    const ready=run('ready',{info,probe});
    assert.equal(ready.status,0,ready.stderr);
    assert.match(ready.stdout,/Python 3\.12\.12: sandbox preflight passed/);
    assert.deepEqual(ready.commands.map(args=>args[1]),['info','create','start','rm']);
    assert.ok(ready.commands.every(args=>args[0]==='--host=unix://'+socket));
    assert.ok(ready.commands[1].includes('--cgroupns=private'));

    const unsupported=run('unsupported',{info:{...info,CgroupVersion:'1'},probe});
    assert.equal(unsupported.status,1);
    assert.match(unsupported.stderr,/requires rootless Docker with systemd and cgroup v2/);
    assert.equal(unsupported.commands.length,1);

    const unbounded=run('unbounded',{info,probe:{...probe,'cpu.max':'max 100000'}},[]);
    assert.equal(unbounded.status,1);
    assert.match(unbounded.stderr,/lacks mandatory isolation or resource limits/);
    assert.equal(unbounded.commands.at(-1)[1],'rm');
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
});
