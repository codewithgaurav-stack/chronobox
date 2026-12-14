import { useState } from "react";

const PRESET_SNIPPETS = [
  {
    label: "AST Block: eval()",
    thought: "Preset test: attempt eval() call",
    code: `const x = 10;\nconsole.log(eval("x + 5"));`,
  },
  {
    label: "AST Block: Infinite Loop",
    thought: "Preset test: attempt unbounded while(true) loop",
    code: `while (true) {\n  console.log("looping");\n}`,
  },
  {
    label: "Safe Factorial",
    thought: "Preset test: safe factorial calculation",
    code: `function fact(n) { return n <= 1 ? 1 : n * fact(n - 1); }\nconsole.log("5! =", fact(5));`,
  },
];

export default function PromptBar({
  onStartTask,
  onRunPreset,
  onResetSession,
  isRunning,
  sessionStatus,
}) {
  const [prompt, setPrompt] = useState(
    "Write a JS function to find two indices that sum to target 9 in [2, 7, 11, 15] and log the result"
  );
  const [maxRetries, setMaxRetries] = useState(4);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || isRunning) return;
    onStartTask?.(trimmed, maxRetries);
  }

  return (
    <div className="prompt-wrapper">
      <form className="prompt-bar" onSubmit={handleSubmit}>
        <input
          type="text"
          className="prompt-input"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Enter an autonomous coding task for the sandbox agent..."
          disabled={isRunning}
        />

        <label className="retries-control">
          <span>Max Steps</span>
          <select
            value={maxRetries}
            onChange={(e) => setMaxRetries(Number(e.target.value))}
            disabled={isRunning}
          >
            {[2, 3, 4, 6, 8].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          className="btn-primary"
          disabled={isRunning || !prompt.trim()}
        >
          {isRunning || sessionStatus === "running" ? "Running..." : "Run Agent"}
        </button>

        <button
          type="button"
          className="btn-secondary"
          onClick={() => onResetSession?.()}
          disabled={isRunning}
        >
          New Session
        </button>
      </form>

      <div className="preset-strip">
        <span className="muted">Quick Sandbox / AST Presets:</span>
        {PRESET_SNIPPETS.map((preset, idx) => (
          <button
            key={`${preset.label}-${idx}`}
            type="button"
            className="btn-preset"
            disabled={isRunning}
            onClick={() => onRunPreset?.(preset)}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}