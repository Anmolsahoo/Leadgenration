import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const tsxCli = fileURLToPath(import.meta.resolve('tsx/cli'));
const services = [
  { name: 'api', entrypoint: 'src/server.ts' },
  { name: 'worker', entrypoint: 'src/worker.ts' },
];

const children = services.map(({ entrypoint }) =>
  spawn(process.execPath, [tsxCli, 'watch', entrypoint], {
    cwd: process.cwd(),
    env: process.env,
    stdio: 'inherit',
  }),
);

let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
}

for (const [index, child] of children.entries()) {
  child.on('error', (error) => {
    console.error(`Failed to start the LeadSphere ${services[index]?.name ?? 'service'}:`, error);
    stop(1);
  });
  child.on('exit', (code, signal) => {
    if (stopping || signal === 'SIGTERM' || signal === 'SIGINT') return;
    console.error(
      `LeadSphere ${services[index]?.name ?? 'service'} stopped unexpectedly with code ${code ?? 'unknown'}.`,
    );
    stop(code && code > 0 ? code : 1);
  });
}

process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
