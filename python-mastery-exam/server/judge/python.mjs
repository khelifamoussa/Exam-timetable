import { spawn, execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { isAbsolute, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { promisify } from 'node:util';

export const PYTHON_VERSION = '3.12.12';
export const MAX_CODE = 12_000;
export const MAX_INPUT = 4_000;
const OUTPUT_LIMIT = 16_000;
const image = 'python:3.12.12-slim-bookworm@sha256:593bd06efe90efa80dc4eee3948be7c0fde4134606dd40d8dd8dbcade98e669c';
const docker = promisify(execFile);

function dockerHostArgs() {
  const runtime = process.env.XDG_RUNTIME_DIR || `/run/user/${process.getuid?.()}`;
  const socket = process.env.PME_DOCKER_SOCKET ?? join(runtime, 'docker.sock');
  if (process.platform !== 'linux' || !isAbsolute(socket)) {
    throw new Error('The judge requires a local rootless Docker socket on Linux');
  }
  return [`--host=unix://${socket}`];
}

async function removeSandbox(name, dockerHost) {
  try { await docker('docker',[...dockerHost,'rm','--force',name],{timeout:5000}); }
  catch (error) {
    if (!String(error.stderr||'').includes('No such container')) console.error('PME sandbox cleanup could not be confirmed');
  }
}

const sandboxProbe = `
import json, os, platform
from pathlib import Path
cgroup = Path('/sys/fs/cgroup')
limits = {name: (cgroup / name).read_text().strip() for name in
          ('cpu.max', 'memory.max', 'memory.swap.max', 'pids.max')}
status = dict(line.split(':', 1) for line in Path('/proc/self/status').read_text().splitlines() if ':' in line)
limits.update(uid=os.geteuid(), interfaces=sorted(os.listdir('/sys/class/net')),
              readonly=bool(os.statvfs('/').f_flag & os.ST_RDONLY),
              capabilities=int(status['CapEff'], 16), no_new_privileges=int(status['NoNewPrivs']),
              version=platform.python_version(), input=input())
print(json.dumps(limits))`;

export async function checkPythonHost() {
  const host = dockerHostArgs();
  let info;
  try {
    const {stdout} = await docker('docker',[...host,'info','--format','{{json .}}'],{timeout:8000});
    info = JSON.parse(stdout);
  } catch {
    throw new Error('Cannot access the rootless Docker daemon. Check Docker and PME_DOCKER_SOCKET.');
  }
  if (!Array.isArray(info?.SecurityOptions) || !info.SecurityOptions.includes('name=rootless') ||
      String(info.CgroupVersion)!=='2' || info.CgroupDriver!=='systemd') {
    throw new Error('The judge requires rootless Docker with systemd and cgroup v2.');
  }
  let probe;
  try {
    const result = await runPython(sandboxProbe,'PME_HOST_CHECK');
    if (result.status==='ok') probe=JSON.parse(result.stdout);
  } catch { /* Report the preflight failure without exposing daemon details. */ }
  if (!probe || probe.version!==PYTHON_VERSION || probe.input!=='PME_HOST_CHECK') {
    throw new Error('Python sandbox preflight failed. Check the pinned image and delegated cgroup controllers.');
  }
  const cpu = /^([1-9]\d*) ([1-9]\d*)$/.exec(probe['cpu.max']);
  if (probe.uid!==65534 || !Array.isArray(probe.interfaces) || probe.interfaces.join(',')!=='lo' ||
      probe.readonly!==true || probe.capabilities!==0 || probe.no_new_privileges!==1 ||
      !cpu || Number(cpu[1])*2>Number(cpu[2]) || !within(probe['memory.max'],96*1024*1024) ||
      probe['memory.swap.max']!=='0' || !within(probe['pids.max'],16)) {
    throw new Error('Python sandbox preflight failed. The container lacks mandatory isolation or resource limits.');
  }
  return probe.version;
}

function within(value, limit) {
  return /^[1-9]\d*$/.test(value) && Number(value)<=limit;
}

export function validProgram(code, input) {
  return typeof code === 'string' && typeof input === 'string' &&
    Buffer.byteLength(code) <= MAX_CODE && Buffer.byteLength(input) <= MAX_INPUT &&
    !code.includes('\0');
}

export async function runPython(code, input, signal) {
  if (!validProgram(code, input)) throw new Error('invalid_program');
  if (signal?.aborted) return {status:'stopped',stdout:'',stderr:'',line:null,elapsedMs:0,version:PYTHON_VERSION};
  const name = 'pme-program-' + randomUUID();
  const dockerHost = dockerHostArgs();
  const started = performance.now();
  const marker = 'PME-START-'+randomUUID()+'\n';
  const args = [
    ...dockerHost, 'create', '-i', '--pull=never', '--name', name,
    '--network=none', '--read-only', '--cgroupns=private', '--user=65534:65534', '--cap-drop=ALL',
    '--security-opt=no-new-privileges', '--memory=96m', '--memory-swap=96m', '--pids-limit=16',
    '--cpus=.5', '--ulimit=cpu=2:2', '--ulimit=nofile=32:32', '--log-driver=none',
  ];
  for (const env of ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','NO_PROXY','FTP_PROXY']) {
    args.push('--env', env+'=', '--env', env.toLowerCase()+'=');
  }
  const bootstrap = "import sys\nmarker = sys.argv.pop()\nsrc = sys.argv.pop()\nsys.stderr.write(marker)\nexec(compile(src, '<student>', 'exec'), {'__name__': '__main__'})";
  args.push(image, 'python', '-I', '-B', '-u', '-c', bootstrap, code, marker);
  try {
    await docker('docker',args,{timeout:18000});
  } catch {
    await removeSandbox(name, dockerHost);
    throw new Error('sandbox_unavailable');
  }
  if (signal?.aborted) {
    await removeSandbox(name, dockerHost);
    return {status:'stopped',stdout:'',stderr:'',line:null,elapsedMs:0,version:PYTHON_VERSION};
  }
  const child = spawn('docker',[...dockerHost,'start','--attach','--interactive',name],{stdio:['pipe','pipe','pipe']});
  let stopped = '', size = 0;
  const stdout = [], stderr = [];
  let stderrStart=Buffer.alloc(0), runningAt;
  let watchdog=setTimeout(()=>stop('startup_timeout'),7500);
  let cleanup;
  function stop(reason) {
    if (stopped) return;
    stopped = reason;
    child.kill('SIGKILL');
    cleanup=removeSandbox(name, dockerHost);
  }
  function capture(chunks, data) {
    if (stopped) return;
    if (size + data.length > OUTPUT_LIMIT) {
      chunks.push(data.subarray(0, Math.max(0, OUTPUT_LIMIT-size)));
      size=OUTPUT_LIMIT;
      stop('output_limit');
      return;
    }
    chunks.push(data);
    size += data.length;
  }
  const abort=()=>stop('stopped');
  signal?.addEventListener('abort',abort,{once:true});
  if (signal?.aborted) abort();
  child.stdout.on('data', data => capture(stdout, data));
  child.stderr.on('data', data => {
    if (stopped) return;
    if (runningAt) {capture(stderr,data);return;}
    stderrStart=Buffer.concat([stderrStart,data]);
    const index=stderrStart.indexOf(marker);
    if (index===-1) {
      if (stderrStart.length>OUTPUT_LIMIT) stop('output_limit');
      return;
    }
    runningAt=performance.now();
    clearTimeout(watchdog);
    watchdog=setTimeout(()=>stop('time_limit'),5000);
    capture(stderr,stderrStart.subarray(index+marker.length));
    stderrStart=Buffer.alloc(0);
  });
  child.stdin.on('error', () => {});
  child.stdin.end(input.endsWith('\n') ? input : input+'\n');
  let codeOrSignal;
  try {
    codeOrSignal = await new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('close', (exitCode, signal) => resolve(exitCode ?? signal));
    });
  } finally {
    clearTimeout(watchdog);
    signal?.removeEventListener('abort',abort);
    await (cleanup||removeSandbox(name, dockerHost));
  }
  const error = (runningAt?Buffer.concat(stderr):stderrStart).toString('utf8');
  if (stopped==='startup_timeout'||(!runningAt&&!stopped&&codeOrSignal!==0)) throw new Error('sandbox_unavailable');
  const line = [...error.matchAll(/File "<student>", line (\d+)/g)].at(-1)?.[1];
  const status = stopped || (codeOrSignal === 0 ? 'ok' : codeOrSignal === 137 ? 'resource_limit' : 'error');
  return {
    status, stdout: Buffer.concat(stdout).toString('utf8'), stderr: error,
    line: line ? Number(line) : null, elapsedMs: Math.round(performance.now()-(runningAt??started)), version: PYTHON_VERSION,
  };
}
