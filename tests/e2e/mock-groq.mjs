/**
 * Minimal OpenAI-compatible stand-in for Groq used ONLY by the E2E suite
 * (GROQ_BASE_URL points here). Production code paths are unchanged: the app
 * makes the same HTTP request it would make to api.groq.com.
 */
import http from "node:http";

const PORT = Number(process.env.MOCK_GROQ_PORT ?? 4799);

function payload(system, user) {
  if (system.includes("content-safety classifier")) {
    const threat = /MOCKTHREAT/.test(user);
    return threat
      ? { flagged: true, categories: ["threat"], severity: "high", messageType: "other" }
      : { flagged: false, categories: [], severity: "none", messageType: "question" };
  }
  if (system.includes('"questions"')) return { questions: ["Mock question one?", "Mock question two?", "Mock question three?", "Mock question four?", "Mock question five?"] };
  if (system.includes('"prompts"')) return { prompts: ["Mock prompt A 👀", "Mock prompt B", "Mock prompt C", "Mock prompt D", "Mock prompt E"] };
  if (system.includes('"replies"')) return { replies: ["Mock reply one 😌", "Mock reply two", "Mock reply three"] };
  return {};
}

http
  .createServer((req, res) => {
    if (req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/plain" }).end("ok");
      return;
    }
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      if (req.headers.authorization !== "Bearer e2e-groq-key") {
        res.writeHead(401).end("{}");
        return;
      }
      const json = JSON.parse(body || "{}");
      const system = json.messages?.[0]?.content ?? "";
      const user = json.messages?.[1]?.content ?? "";
      res.writeHead(200, { "Content-Type": "application/json" }).end(
        JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload(system, user)) } }], usage: { prompt_tokens: 120, completion_tokens: 40 } }),
      );
    });
  })
  .listen(PORT, () => process.stdout.write(`mock groq listening on ${PORT}\n`));
