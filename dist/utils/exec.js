import { spawn, execFile } from 'child_process';
import { promisify } from 'util';
import ora from 'ora';
import chalk from 'chalk';
const execFileAsync = promisify(execFile);
/**
 * Run a command and capture stdout/stderr.
 * Throws on non-zero exit code.
 */
export async function run(cmd, args = [], opts = {}) {
    try {
        const { stdout, stderr } = await execFileAsync(cmd, args, {
            maxBuffer: 10 * 1024 * 1024,
            env: { ...process.env, ...opts.env },
            ...opts,
        });
        return {
            stdout: String(stdout || '').trim(),
            stderr: String(stderr || '').trim()
        };
    }
    catch (err) {
        const e = err;
        throw new Error(`Command failed: ${cmd} ${args.join(' ')}\n${e.stderr || e.message}`);
    }
}
/**
 * Run a command and capture output, returning null on failure instead of throwing.
 */
export async function runSafe(cmd, args = [], opts = {}) {
    try {
        return await run(cmd, args, opts);
    }
    catch {
        return null;
    }
}
/**
 * Run a command with inherited stdio (interactive).
 * Returns exit code.
 */
export function runInteractive(cmd, args = [], opts = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(cmd, args, {
            stdio: 'inherit',
            env: { ...process.env, ...opts.env },
            ...opts,
        });
        child.on('error', reject);
        child.on('close', (code) => {
            if (code !== 0) {
                reject(new Error(`${cmd} exited with code ${code}`));
            }
            else {
                resolve(code ?? 0);
            }
        });
    });
}
/**
 * Run a command, capturing stdout line by line.
 * Calls onLine(line) for each stdout line.
 * Returns { stdout, stderr }.
 */
export function runCapture(cmd, args = [], opts = {}) {
    return new Promise((resolve, reject) => {
        const stdoutChunks = [];
        const stderrChunks = [];
        const child = spawn(cmd, args, {
            env: { ...process.env, ...opts.env },
            ...opts,
        });
        child.stdout?.on('data', (d) => stdoutChunks.push(d.toString()));
        child.stderr?.on('data', (d) => stderrChunks.push(d.toString()));
        if (opts.onLine) {
            child.stdout?.on('data', (d) => {
                d.toString().split('\n').filter(Boolean).forEach(opts.onLine);
            });
        }
        child.on('error', reject);
        child.on('close', (code) => {
            const out = stdoutChunks.join('').trim();
            const err = stderrChunks.join('').trim();
            if (code !== 0) {
                reject(new Error(`${cmd} exited with code ${code}\n${err}`));
            }
            else {
                resolve({ stdout: out, stderr: err });
            }
        });
    });
}
/**
 * Run a command with a spinner. Shows success/fail on completion.
 */
export async function runWithSpinner(text, fn) {
    const spinner = ora(text).start();
    try {
        const result = await fn(spinner);
        spinner.succeed();
        return result;
    }
    catch (err) {
        spinner.fail(chalk.red(err.message));
        throw err;
    }
}
/**
 * Spawn a process, write stdinData to its stdin, and capture stdout.
 * Useful for commands that read from stdin.
 */
export function spawnWithStdin(cmd, args, stdinData, opts = {}) {
    return new Promise((resolve, reject) => {
        const stdoutChunks = [];
        const stderrChunks = [];
        const child = spawn(cmd, args, {
            stdio: ['pipe', 'pipe', 'pipe'],
            env: { ...process.env, ...opts.env },
        });
        child.stdout.on('data', (d) => stdoutChunks.push(d.toString()));
        child.stderr.on('data', (d) => stderrChunks.push(d.toString()));
        child.on('error', reject);
        child.on('close', (code) => {
            const out = stdoutChunks.join('').trim();
            const err = stderrChunks.join('').trim();
            if (code !== 0) {
                reject(new Error(`${cmd} exited with code ${code}\n${err}`));
            }
            else {
                resolve({ stdout: out, stderr: err });
            }
        });
        if (stdinData) {
            child.stdin.write(stdinData);
            child.stdin.end();
        }
    });
}
/**
 * Check if a command exists in PATH.
 */
export async function commandExists(cmd) {
    try {
        await run('which', [cmd]);
        return true;
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=exec.js.map