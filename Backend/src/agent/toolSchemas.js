export const AGENT_TOOLS = [
  {
    name: "run_code",
    description: "Execute JavaScript (ESM) code inside the isolated Docker sandbox.",
    parameters: {
      type: "object",
      properties: {
        thought: { type: "string", description: "Brief reasoning for this step" },
        code: { type: "string", description: "JavaScript code to run in sandbox" },
      },
      required: ["thought", "code"],
    },
  },
  {
    name: "finish",
    description: "Complete the task and present the final summary.",
    parameters: {
      type: "object",
      properties: {
        thought: { type: "string" },
        summary: { type: "string" },
      },
      required: ["thought", "summary"],
    },
  },
];

export function parseAgentAction(rawText) {
  const cleaned = String(rawText)
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  const parsed = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== "object" || !parsed.tool) {
    throw new Error("Agent response must be a JSON object with a 'tool' field");
  }
  return parsed;
}