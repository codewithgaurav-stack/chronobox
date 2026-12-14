import { spawn } from "child_process";

function runLocalNodeFallback(code, { timeoutMs = 5000, onStdout, onStderr, startedAt }) {
  return new Promise((resolve) => {
    const safeEnv = {
      PATH: process.env.PATH || "",
      ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}),
      ...(process.env.TEMP ? { TEMP: process.env.TEMP } : {}),
      ...(process.env.TMP ? { TMP: process.env.TMP } : {}),
    };

    const child = spawn(
      process.execPath,
      ["--input-type=module", "-e", code],
      {
        stdio: ["ignore", "pipe", "pipe"],
        env: safeEnv,
      }
    );

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      if (typeof onStdout === "function") onStdout(text);
    });

    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      stderr += text;
      if (typeof onStderr === "function") onStderr(text);
    });

    child.on("error", (err) => {
      finish({
        ok: false,
        mode: "local-fallback",
        durationMs: Date.now() - startedAt,
        exitCode: 1,
        timedOut: false,
        stdout: stdout.trim(),
        stderr: `${stderr}\nLocal fallback error: ${err.message}`.trim(),
      });
    });

    child.on("close", (exitCode) => {
      if (timedOut) {
        stderr = `${stderr}\nExecution timed out after ${timeoutMs}ms`.trim();
      }

      finish({
        ok: !timedOut && exitCode === 0,
        mode: "local-fallback",
        durationMs: Date.now() - startedAt,
        exitCode: exitCode ?? 1,
        timedOut,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
      });
    });
  });
}

export function runInDockerSandbox(
  code,
  {
    image = "node:20-alpine",
    timeoutMs = 5000,
    memoryLimit = "128m",
    cpuLimit = "0.5",
    onStdout = null,
    onStderr = null,
  } = {}
) {
  const startedAt = Date.now();

  return new Promise((resolve) => {
    const containerName = `chronobox-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const args = [
      "run",
      "--rm",
      "--name",
      containerName,
      "--network=none",
      "--read-only",
      "--tmpfs",
      "/tmp:rw,nosuid,size=32m",
      `--memory=${memoryLimit}`,
      `--cpus=${cpuLimit}`,
      image,
      "node",
      "--input-type=module",
      "-e",
      code,
    ];

    const child = spawn("docker", args, {
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      spawn("docker", ["rm", "-f", containerName], { stdio: "ignore" });
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      if (typeof onStdout === "function") onStdout(text);
    });

    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      stderr += text;
      if (typeof onStderr === "function") onStderr(text);
    });

    child.on("error", async (err) => {
      if (err.code === "ENOENT") {
        const fallbackResult = await runLocalNodeFallback(code, {
          timeoutMs,
          onStdout,
          onStderr,
          startedAt,
        });
        return finish(fallbackResult);
      }

      finish({
        ok: false,
        mode: "docker",
        durationMs: Date.now() - startedAt,
        exitCode: 1,
        timedOut: false,
        stdout,
        stderr: `${stderr}\nDocker spawn error: ${err.message}`.trim(),
      });
    });

    child.on("close", async (exitCode) => {
      const dockerDaemonUnavailable =
        !timedOut &&
        exitCode !== 0 &&
        /cannot connect to the docker daemon|is the docker daemon running|error during connect/i.test(
          stderr
        );

      if (dockerDaemonUnavailable) {
        const fallbackResult = await runLocalNodeFallback(code, {
          timeoutMs,
          onStdout,
          onStderr,
          startedAt,
        });
        return finish(fallbackResult);
      }

      if (timedOut) {
        stderr = `${stderr}\nExecution timed out after ${timeoutMs}ms`.trim();
      }

      finish({
        ok: !timedOut && exitCode === 0,
        mode: "docker",
        durationMs: Date.now() - startedAt,
        exitCode: exitCode ?? 1,
        timedOut,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
      });
    });
  });
}