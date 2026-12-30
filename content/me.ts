import type { Scene } from "@/lib/show";
export type Work = { id: string; name: string; world: Scene["world"]; text: string; facts: [string, string][]; stack: string };
export const work: Work[] = [
  { id: "tekprep", name: "TekPrep", world: "night", text: "A live voice interview, run by a team of AI agents. One asks. The others score, summarize, rank and decide who moves up.", facts: [["Questions", "come from your CV and the job description"], ["Voice", "it listens, thinks and answers out loud, live"], ["Agents", "run side by side on my own orchestrator"]], stack: "Python, FastAPI, Next.js, my own orchestrator" },
  { id: "tekbot", name: "TekBot", world: "day", text: "Everyone builds their own bot from zero. This is the one you plug in instead, then ask for your data in plain words.", facts: [["Gateway", "Rust. It holds the keys and checks every query"], ["Agent", "Python. It never sees your rows, tokens or keys"], ["Plan", "anything outside your schema is rejected"]], stack: "Rust, Python, MCP, Next.js" },
  { id: "vercus", name: "Vercus", world: "red", text: "My answer to bad interviews: a simulator with five levels. Fail a topic and an AI tutor teaches you exactly that topic.", facts: [["Stages", "introduction, technical, salary"], ["Tutor", "starts from the questions you missed"], ["Result", "a performance report and study notes"]], stack: "Next.js, FastAPI, RAG, WebGL" },
  { id: "sentinel", name: "Sentinel", world: "night", text: "Nobody can watch every camera. Sentinel flags threats, reads number plates and measures speed, then saves the proof.", facts: [["Sees", "YOLOv8 and OpenCV on the camera feed"], ["Decides", "threats, plates and speed, each on its own"], ["Protects", "each role sees only its own sites"]], stack: "Python, YOLOv8, OpenCV, Supabase" },
  { id: "logistics", name: "Logistics ERP", world: "day", text: "Money disappears between an invoice and a truck. Here a shipment can’t exist until a valid invoice is locked to it.", facts: [["Rule", "no free invoice, no shipment"], ["Ledgers", "profit, loss and balance from live data"], ["Sync", "every screen updates by itself"]], stack: "Next.js, Firebase" },
  { id: "erp", name: "ERP AI", world: "night", text: "The answers were locked inside the company’s ERP. I designed the layer on top that forecasts and answers in plain language.", facts: [["Read-only", "the live ERP is never touched"], ["Ready", "forecasts are worked out before you ask"], ["Access", "your role decides what you can see"]], stack: "MongoDB, Python, function calling" },
  { id: "contenta", name: "Contenta", world: "red", text: "One idea in. A different post for every platform out, each in the right tone.", facts: [["Input", "an idea, a tone and a platform"], ["Images", "a vision step turns them into captions"], ["Kept", "profiles and favourites"]], stack: "TypeScript, Next.js, Firebase" },
];
export const scenes: Scene[] = [{ word: "", world: "night" }, ...work.map((w) => ({ word: w.name, world: w.world })), { word: "", world: "night" }];
export type Stop = { sign: string; tone: "black" | "steel" | "red" | "white"; title: string; text: string };
export const journey: Stop[] = [
  { sign: "2022", tone: "black", title: "I started with the basics.", text: "Software engineering at UBIT, University of Karachi." },
  { sign: "2023", tone: "steel", title: "First real team.", text: "An internship at The 7th Zodiac, February to April." },
  { sign: "200+", tone: "red", title: "Then came the no’s.", text: "After every one I ate, slept, reset, opened the laptop and built something." },
  { sign: "2025", tone: "steel", title: "I finished the degree.", text: "BS Software Engineering, done in December." },
  { sign: "2026", tone: "white", title: "Then came the yes.", text: "AI engineer at TekDex since April. I built TekPrep and TekBot there, alone." },
];
export const about = "I’m Basit. I build AI agents that do real work. I don’t have a way back. It’s forward, or buried where I am.";
/** The stack, bottom layer first. `name` is cut into the slab, so its letters must exist in digits.json (head-work/digits.py). The last one is the bowl on top. */
export const toolkit: { name: string; line: string; tools: string }[] = [
  { name: "Cloud", line: "The ground it runs on.", tools: "Docker, AWS, Terraform, GitHub Actions, Linux, Vercel" },
  { name: "Data", line: "Everything it knows.", tools: "PostgreSQL, MongoDB, Redis, Firebase, Supabase" },
  { name: "Rust", line: "For the parts that can’t fail.", tools: "Rust, for gateways, keys and access" },
  { name: "Python", line: "The engine room.", tools: "Python, FastAPI, Celery, Django, Flask" },
  { name: "Node", line: "The second engine.", tools: "Node.js, Express, GraphQL" },
  { name: "Vision", line: "So it can see.", tools: "YOLOv8, OpenCV, CNNs" },
  { name: "Models", line: "Rented or run at home.", tools: "OpenAI, Anthropic and Google GenAI SDKs, Hugging Face, Ollama, vLLM, PyTorch" },
  { name: "Memory", line: "So it remembers.", tools: "RAG, LlamaIndex, Pinecone, Qdrant, Weaviate, pgvector, ChromaDB" },
  { name: "Agents", line: "Where it starts to think.", tools: "My own orchestrator, LangGraph, LangChain, CrewAI, Google ADK, OpenAI Agents SDK, Claude Agent SDK, AutoGen, MCP" },
  { name: "Sandbox", line: "So it can act without breaking things.", tools: "E2B, isolated Docker containers, tool calling" },
  { name: "Evals", line: "So I know it works.", tools: "LangSmith, Langfuse, DeepEval" },
  { name: "Web", line: "The part you touch.", tools: "TypeScript, React, Next.js, Three.js, WebGL, GSAP, Tailwind" },
  { name: "Off the clock", line: "And this runs me.", tools: "Good food, anime, being comfortable. Now tap any layer." },
];
export const wants: { short: string; label: string; subject: string; body: string }[] = [
  { short: "A job", label: "talk about a job.", subject: "A job for you", body: "Hi Basit,\n\nI want to talk about a job.\n\n" },
  { short: "A project", label: "build something.", subject: "Let's build something", body: "Hi Basit,\n\nI want to build something. Here's the idea:\n\n" },
  { short: "Agents", label: "talk about agents.", subject: "About AI agents", body: "Hi Basit,\n\nI want to talk about agents.\n\n" },
  { short: "Just hi", label: "just say hi.", subject: "Hi", body: "Hi Basit,\n\n" },
];
export const contact = { personal: "basit2003.khi@gmail.com", company: "syed.basit@tekdexinc.com", phone: "+92 305 3659050" };

/** The file starts four bars before the first drop (0:45 of the original) and ends after the last chorus. drop: seconds into the file where the second drop hits, which is timed to the end of the tunnel. */
export const song = { src: "music/two-faced.mp3", drop: 175.13, volume: .55 };
