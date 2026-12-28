import { spawn } from 'node:child_process';
import { addAbortListener } from 'node:events';
import { TextDecoder } from 'node:util';
import type { SandboxLimits } from './sandbox';

export interface DockerOptions {
  /** 仅由服务端在构造时指定，默认从受信的 PATH 查找 docker。 */
  dockerPath?: string;
  /** 只连接本地 Unix socket。 */
  socketPath?: string;
}

export interface DockerTask {
  image: string;
  command: readonly string[];
  limits: Readonly<SandboxLimits>;
}

export class DockerFailure extends Error {
  constructor(readonly code: 'SANDBOX_UNAVAILABLE' | 'SANDBOX_INVALID_OUTPUT' | 'SANDBOX_OUTPUT_LIMIT') {
    super(code);
  }
}

const failure = () => new Error('Sandbox process failed');
const idPattern = /^[a-f0-9]{64}$/;

// CLI 只接收固定选项和服务端登记的程序。输入通过管道传输，stderr 计入预算但不返回。
function command(
  options: Required<DockerOptions>, args: string[], signal: AbortSignal, input?: Buffer, budget = 8192,
): Promise<string> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = spawn(options.dockerPath, ['--host=unix://' + options.socketPath, ...args], {
      // 排除用户的 Docker 上下文和代理配置，防止 CLI 自动向容器注入代理凭据。
      shell: false, env: { PATH: process.env.PATH, DOCKER_CONFIG: '/var/empty' }, signal, killSignal: 'SIGKILL',
    });
    const chunks: Buffer[] = [];
    let total = 0;
    const consume = (chunk: Buffer, keep: boolean) => {
      total += chunk.length;
      if (total > budget) {
        child.kill('SIGKILL');
        reject(input ? new DockerFailure('SANDBOX_OUTPUT_LIMIT') : failure());
      } else if (keep) chunks.push(chunk);
    };
    child.stdout.on('data', (chunk: Buffer) => consume(chunk, true));
    child.stderr.on('data', (chunk: Buffer) => consume(chunk, false));
    child.once('error', () => reject(failure()));
    child.stdin.on('error', () => {
      child.kill('SIGKILL');
      reject(failure());
    });
    child.once('close', code => {
      if (code !== 0) return reject(failure());
      try {
        resolve(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
      } catch {
        reject(new DockerFailure('SANDBOX_INVALID_OUTPUT'));
      }
    });
    child.stdin.end(input);
  });
}

// 全容器每 100ms 的 CFS 配额，额外预留跨周期的一份。另设每个进程的 CPU 秒数硬限制。
export function cpuQuota(limits: SandboxLimits) {
  const periods = Math.ceil(limits.timeoutMs / 100) + 1;
  return Math.floor(Math.min(limits.cpuTimeMs, limits.timeoutMs) * 1000 / periods);
}

/** 每次调用一个实例。创建尚在途时，清理必须等到拿到真实 ID 后才能移除容器。 */
export class DockerExecution {
  private readonly creation = new AbortController();
  private pending?: Promise<string>;
  private readonly label: string;
  cleanupState: 'not-needed' | 'confirmed' | 'unconfirmed' = 'not-needed';

  constructor(
    private readonly options: Required<DockerOptions>,
    private readonly task: DockerTask,
    private readonly executionId: string,
  ) {
    this.label = 'elpis.execution=' + executionId;
  }

  private async inspect(id: string, state: 'created' | 'exited', signal: AbortSignal) {
    const format = '{{.Image}} {{.HostConfig.Privileged}} {{len .Mounts}} {{.State.Status}} {{.State.ExitCode}} {{.State.OOMKilled}}';
    const response = await command(this.options, ['inspect', '--type=container', '--format', format, id], signal);
    if (response.trim() !== this.task.image + ' false 0 ' + state + ' 0 false') throw failure();
  }

  async execute(input: Buffer, signal: AbortSignal): Promise<string> {
    const format = '{{.OSType}} {{.MemoryLimit}} {{.SwapLimit}} {{.CPUCfsPeriod}} {{.CPUCfsQuota}} {{.PidsLimit}}'
      + '{{range .SecurityOptions}}{{println}}{{.}}{{end}}';
    const info = await command(this.options, ['info', '--format', format], signal).catch(() => '');
    const [resources, ...features] = info.trim().split('\n');
    if (resources !== 'linux true true true true true' || !features.some(s => /^name=seccomp(,|$)/.test(s))) {
      throw new DockerFailure('SANDBOX_UNAVAILABLE');
    }
    signal.throwIfAborted();
    const { limits, image, command: [executable, ...args] } = this.task;
    const seconds = Math.ceil(limits.cpuTimeMs / 1000);
    this.cleanupState = 'unconfirmed';
    this.pending = command(this.options, [
      'create', '--pull=never', '--name=elpis-' + this.executionId, '--label=' + this.label,
      '--network=none', '--read-only', '--user=65534:65534', '--cap-drop=ALL',
      '--security-opt=no-new-privileges', '--security-opt=seccomp=builtin',
      '--log-driver=none', '--no-healthcheck', '--restart=no',
      '--pids-limit=32', '--memory=' + limits.memoryMb + 'm', '--memory-swap=' + limits.memoryMb + 'm',
      '--cpu-period=100000', '--cpu-quota=' + cpuQuota(limits), '--ulimit=cpu=' + seconds + ':' + seconds,
      '--ulimit=nofile=64:64', '--ulimit=core=0:0', '--interactive', '--entrypoint=' + executable,
      image, ...args,
    ], this.creation.signal).then(result => {
      const id = result.trim();
      if (!idPattern.test(id)) throw failure();
      return id;
    });
    const id = await this.pending;
    await this.inspect(id, 'created', signal);
    const text = await command(this.options, ['start', '--attach', '--interactive', id], signal, input, limits.maxOutputBytes);
    await this.inspect(id, 'exited', signal);
    return text;
  }

  async cleanup(signal: AbortSignal) {
    if (!this.pending) return;
    const listener = addAbortListener(signal, () => this.creation.abort());
    const lookup = async () => (await command(this.options, [
      'ps', '--all', '--quiet', '--no-trunc', '--filter', 'label=' + this.label,
    ], signal)).trim();
    try {
      // 创建命令异常退出也可能已经留下资源，仅查本次随机标签，绝不按应用提供的名称删除。
      const id = await this.pending.catch(lookup);
      // 创建响应丢失时，一次空查询不能排除引擎还在处理创建请求。
      if (!idPattern.test(id)) throw failure();
      await command(this.options, ['rm', '--force', '--volumes', id], signal);
      if (await lookup()) throw failure();
      signal.throwIfAborted();
      this.cleanupState = 'confirmed';
    } finally {
      listener[Symbol.dispose]();
    }
  }
}
