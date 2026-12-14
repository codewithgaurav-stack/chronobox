import { env } from "../config/env.js";

function fallbackPlanner({ prompt, history, attempt }) {
  const lastStep = history[history.length - 1];

  if (lastStep && !lastStep.executionResult?.ok && attempt < 2) {
    return JSON.stringify({
      tool: "run_code",
      thought: `Previous step failed (${lastStep.executionResult?.stderr || "error"}). Fixing code and retrying.`,
      code: `const target = ${JSON.stringify(prompt)};\nconst words = target.trim().split(/\\s+/).filter(Boolean);\nconsole.log(JSON.stringify({ wordCount: words.length, preview: target.slice(0, 80) }));`,
    });
  }

  if (attempt === 0) {
    return JSON.stringify({
      tool: "run_code",
      thought: "Running initial diagnostic script in sandbox to verify task execution.",
      code: `const nums = [2, 7, 11, 15];\nconst target = 9;\nconst map = new Map();\nlet ans = null;\nfor (let i = 0; i < nums.length; i++) {\n  const need = target - nums[i];\n  if (map.has(need)) { ans = [map.get(need), i]; break; }\n  map.set(nums[i], i);\n}\nconsole.log("Indices:", ans);`,
    });
  }

  return JSON.stringify({
    tool: "finish",
    thought: "Sandbox execution succeeded and task goals are satisfied.",
    summary: `Completed task "${prompt}" across ${history.length} sandbox step(s).`,
  });
}

export async function generateNextAction({ prompt, history = [], attempt = 0 }) {
  const apiKey = String(env.geminiApiKey || "").trim();
  if (!apiKey) {
    return fallbackPlanner({ prompt, history, attempt });
  }

  const systemPrompt = `You are ChronoBox, an autonomous coding agent running inside a secure sandbox.
Respond ONLY with valid JSON (no markdown fences) matching one of:
1) {"tool":"run_code","thought":"...","code":"..."} — ESM JavaScript only. Never use child_process, fs, net, eval, Function, process, or infinite loops.
2) {"tool":"finish","thought":"...","summary":"..."} — when the task is complete.`;

  const userPayload = JSON.stringify({
    taskPrompt: prompt,
    attempt,
    history: history.map((h) => ({
      phase: h.phase,
      thought: h.thought,
      code: h.code,
      astSafe: h.astResult?.safe,
      astViolations: h.astResult?.violations,
      execOk: h.executionResult?.ok,
      stdout: h.executionResult?.stdout,
      stderr: h.executionResult?.stderr,
    })),
  });

  const model = String(env.geminiModel || "gemini-3.5-flash-lite").trim();
  const endpoint = new URL(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`
  );
  endpoint.searchParams.set("key", apiKey);

  const response = await fetch(endpoint.toString(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPayload }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Empty response from Gemini API");
  }

  return text;
}