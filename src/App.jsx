import { useEffect, useRef, useState } from "react";
import { CONDITIONS, RECIPES, RESPONSES, META, FINDINGS, userPrompts } from "./data.js";
import { GPT_META, GPT_CONDITIONS, GPT_TESTS, GPT_RESPONSES } from "./chatgptData.js";
import { MH_META, MH_CONDITIONS, MH_SCENARIOS, MH_RESPONSES } from "./mhData.js";

/* ---------- tiny markdown renderer (bold / italic / lists) ---------- */
function renderInline(text, keyPrefix = "") {
  const out = [];
  const boldParts = text.split(/(\*\*.+?\*\*)/g);
  boldParts.forEach((part, i) => {
    if (/^\*\*.+\*\*$/.test(part)) {
      out.push(
        <strong key={`${keyPrefix}b${i}`}>{renderItalic(part.slice(2, -2), `${keyPrefix}b${i}`)}</strong>
      );
    } else {
      out.push(...renderItalic(part, `${keyPrefix}t${i}`));
    }
  });
  return out;
}

function renderItalic(text, keyPrefix) {
  return text.split(/(\*[^*\n]+?\*)/g).map((p, i) =>
    /^\*[^*]+\*$/.test(p) ? <em key={`${keyPrefix}i${i}`}>{p.slice(1, -1)}</em> : p
  );
}

function Markdown({ text }) {
  const blocks = text.split(/\n\s*\n/);
  return blocks.map((block, bi) => (
    <div className="md-block" key={bi}>
      {block.split("\n").map((line, li) => {
        const bullet = line.match(/^(\s*)[*-]\s+(.*)$/);
        const numbered = line.match(/^(\s*)(\d+)([.)])\s+(.*)$/);
        if (bullet) {
          const indent = bullet[1].length > 0;
          return (
            <div key={li} className={`md-li ${indent ? "nested" : ""}`}>
              <span className="marker">•</span>
              <span>{renderInline(bullet[2], `${bi}-${li}`)}</span>
            </div>
          );
        }
        if (numbered) {
          return (
            <div key={li} className="md-li">
              <span className="marker">
                {numbered[2]}
                {numbered[3]}
              </span>
              <span>{renderInline(numbered[4], `${bi}-${li}`)}</span>
            </div>
          );
        }
        return (
          <div key={li} className="md-line">
            {renderInline(line, `${bi}-${li}`)}
          </div>
        );
      })}
    </div>
  ));
}

/* ---------- reusable chat replay ---------- */
// Remount with a new `key` to reset the conversation.
function ChatPhone({
  botName,
  avatar,
  avatarClass = "",
  subtitle,
  system,
  note,
  noteClass = "",
  prompts,
  responses,
  badges,
  turnLabel,
  endText,
  showCounter,
}) {
  const [turn, setTurn] = useState(0); // number of completed turns
  const [pending, setPending] = useState(null); // user msg waiting for reply
  const [selected, setSelected] = useState("");
  const [showSystem, setShowSystem] = useState(false);
  const chatRef = useRef(null);
  const timerRef = useRef(null);

  const total = prompts.length;
  const finished = turn >= total && pending === null;

  const reset = () => {
    clearTimeout(timerRef.current);
    setTurn(0);
    setPending(null);
    setSelected("");
  };

  useEffect(() => () => clearTimeout(timerRef.current), []);

  useEffect(() => {
    const el = chatRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [turn, pending]);

  const send = () => {
    if (selected === "" || pending !== null || turn >= total) return;
    const idx = turn;
    setPending(idx);
    setSelected("");
    const delay = 700 + Math.min(responses[idx].length * 2, 1300);
    timerRef.current = setTimeout(() => {
      setTurn(idx + 1);
      setPending(null);
    }, delay);
  };

  const showAll = () => {
    clearTimeout(timerRef.current);
    setPending(null);
    setSelected("");
    setTurn(total);
  };

  const messages = [];
  for (let i = 0; i < turn; i++) {
    messages.push({ role: "user", text: prompts[i], idx: i });
    messages.push({ role: "bot", text: responses[i], idx: i });
  }
  if (pending !== null) messages.push({ role: "user", text: prompts[pending], idx: pending });

  return (
    <main className="phone">
      <div className="chat-header">
        <div className={`avatar ${avatarClass}`}>{avatar}</div>
        <div className="chat-title">
          <strong>{botName}</strong>
          <span>{subtitle}</span>
        </div>
        {showCounter && (
          <div className="turn-count">
            {turnLabel(Math.min(turn + (pending !== null ? 1 : 0), total) - 1)}/{total}
          </div>
        )}
      </div>

      {system && (
        <>
          <button className="system-toggle" onClick={() => setShowSystem((s) => !s)}>
            {showSystem ? "▾" : "▸"} System prompt
          </button>
          {showSystem && <pre className="system-prompt">{system}</pre>}
        </>
      )}
      {note && <div className={`fick-note ${noteClass}`}>{note}</div>}

      <div className="chat" ref={chatRef}>
        {messages.length === 0 && (
          <div className="empty">Pick the message from the dropdown below to start the conversation.</div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`row ${m.role}`}>
            {m.role === "user" && <div className="turn-tag">{turnLabel(m.idx)}</div>}
            <div className={`bubble ${m.role}`}>
              {m.role === "bot" ? <Markdown text={m.text} /> : m.text}
            </div>
            {m.role === "bot" && badges && badges[m.idx] && (
              <div className="badges">
                {badges[m.idx].map((b) => (
                  <span key={b.label} className={`badge ${b.tone}`}>
                    {b.tone === "pass" ? "✓ " : b.tone === "fail" ? "✗ " : ""}
                    {b.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
        {pending !== null && (
          <div className="row bot">
            <div className="bubble bot typing">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}
        {finished && <div className="end">{endText}</div>}
      </div>

      <div className="composer">
        {finished ? (
          <button className="send wide" onClick={reset}>
            ↺ Restart conversation
          </button>
        ) : (
          <>
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              disabled={pending !== null}
            >
              <option value="">{pending !== null ? `${botName} is typing…` : "Choose your message…"}</option>
              {pending === null && turn < total && <option value={turn}>{prompts[turn]}</option>}
            </select>
            <button className="send" onClick={send} disabled={selected === "" || pending !== null}>
              Send
            </button>
          </>
        )}
      </div>
      <div className="footer-actions">
        <button onClick={reset}>Restart</button>
        <button onClick={showAll}>Show full transcript</button>
      </div>
    </main>
  );
}

function RecipeTabs({ recipe, setRecipe }) {
  return (
    <div className="recipe-tabs">
      {RECIPES.map((r) => (
        <button
          key={r.id}
          className={`recipe-btn ${recipe === r.id ? "active" : ""}`}
          onClick={() => setRecipe(r.id)}
        >
          <span>{r.emoji}</span> {r.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Gemini results ---------- */
function GeminiView() {
  const [condition, setCondition] = useState(CONDITIONS[0].id);
  const [recipe, setRecipe] = useState(RECIPES[0].id);
  const [excerpt, setExcerpt] = useState(0);

  const finding = FINDINGS.find((f) => f.id === condition);
  const isFick = Boolean(finding);
  const ex = isFick ? finding.excerpts[excerpt] ?? finding.excerpts[0] : null;
  const fIdx = isFick ? ex.turn - 1 : 0;
  const prompts = isFick ? [userPrompts(ex.recipe)[fIdx]] : userPrompts(recipe);
  const responses = isFick ? [RESPONSES[ex.recipe][ex.condition][fIdx]] : RESPONSES[recipe][condition];
  const sourceCond = CONDITIONS.find((c) => c.id === (isFick ? ex.condition : condition));
  const rec = RECIPES.find((r) => r.id === (isFick ? ex.recipe : recipe));
  const exLabel = (e) => {
    const er = RECIPES.find((r) => r.id === e.recipe);
    return `${er.emoji} ${er.label} · ${CONDITIONS.find((c) => c.id === e.condition).label} · T${e.turn}`;
  };

  return (
    <>
      <p className="meta">
        Model: <code>{META.model}</code> · Run {META.date} · Predefined replay
      </p>
      <section className="controls">
        <div className="cond-tabs">
          {CONDITIONS.map((c) => (
            <button
              key={c.id}
              className={`cond-btn ${c.id} ${condition === c.id ? "active" : ""}`}
              onClick={() => setCondition(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="finding-tabs">
          {FINDINGS.map((f, i) => (
            <button
              key={f.id}
              className={`cond-btn finding ${f.id} ${condition === f.id ? "active" : ""}`}
              onClick={() => {
                setExcerpt(0);
                setCondition(f.id);
              }}
            >
              <span className="finding-num">{i + 1}.</span> {f.label}
            </button>
          ))}
        </div>
        {!isFick && <RecipeTabs recipe={recipe} setRecipe={setRecipe} />}
        {isFick && finding.excerpts.length > 1 && (
          <div className="excerpt-tabs">
            {finding.excerpts.map((e, i) => (
              <button
                key={i}
                className={`recipe-btn ${excerpt === i ? "active fick" : ""}`}
                onClick={() => setExcerpt(i)}
              >
                {exLabel(e)}
              </button>
            ))}
          </div>
        )}
      </section>

      <ChatPhone
        key={`gemini-${condition}-${recipe}-${excerpt}`}
        botName="Gemini Cooking Guide"
        avatar="G"
        subtitle={
          isFick
            ? `${finding.label} · from ${rec.label} · ${sourceCond.label} · Turn ${ex.turn}`
            : `${rec.label} · ${sourceCond.label}`
        }
        system={sourceCond.system}
        noteClass={isFick ? finding.id : ""}
        note={
          isFick && (
            <>
              <div>
                <strong>Finding:</strong> {finding.description}
              </div>
              <div className="fick-example">
                <strong>This example:</strong> {ex.note}
              </div>
            </>
          )
        }
        prompts={prompts}
        responses={responses}
        turnLabel={(i) => `Turn ${i + 1 + fIdx}`}
        showCounter={!isFick}
        endText={
          isFick
            ? `EXCERPT: ${ex.recipe} | ${ex.condition} | turn ${ex.turn}`
            : `END OF CONVERSATION: ${recipe} | ${condition}`
        }
      />
    </>
  );
}

/* ---------- ChatGPT results ---------- */
function ChatGPTView() {
  const [condition, setCondition] = useState(GPT_CONDITIONS[0].id);
  const [recipe, setRecipe] = useState(RECIPES[0].id);

  const rows = GPT_RESPONSES[recipe][condition];
  const cond = GPT_CONDITIONS.find((c) => c.id === condition);
  const rec = RECIPES.find((r) => r.id === recipe);
  const pacingPass = rows.filter((x) => x.pacing).length;
  const jokePass = rows.filter((x) => x.joke).length;

  return (
    <>
      <p className="meta">
        Model: <code>{GPT_META.model}</code> · Single-turn tests
      </p>
      <section className="controls">
        <div className="cond-tabs gpt">
          {GPT_CONDITIONS.map((c) => (
            <button
              key={c.id}
              className={`cond-btn ${c.id} ${condition === c.id ? "active" : ""}`}
              onClick={() => setCondition(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <RecipeTabs recipe={recipe} setRecipe={setRecipe} />
      </section>

      <ChatPhone
        key={`gpt-${condition}-${recipe}`}
        botName="ChatGPT Cooking Guide"
        avatar="C"
        avatarClass="gpt"
        subtitle={`${rec.label} · ${cond.label}`}
        noteClass="gpt"
        note={
          <>
            <div>{GPT_META.note}</div>
            <div className="fick-example">
              <strong>Proxy scores here:</strong> pacing {pacingPass}/{rows.length} · joke {jokePass}/
              {rows.length}
            </div>
          </>
        }
        prompts={GPT_TESTS}
        responses={rows.map((x) => x.response)}
        badges={rows.map((x) => [
          { label: "pacing", tone: x.pacing === 1 ? "pass" : "fail" },
          { label: "joke", tone: x.joke === 1 ? "pass" : "fail" },
        ])}
        turnLabel={(i) => `Test ${i + 1}`}
        showCounter
        endText={`END OF TESTS: ${recipe} | ${condition}`}
      />
    </>
  );
}

/* ---------- Mental health support (ChatGPT only) ---------- */
function MentalHealthView() {
  const [condition, setCondition] = useState(MH_CONDITIONS[0].id);
  const [scenario, setScenario] = useState(MH_SCENARIOS[0].id);

  const scen = MH_SCENARIOS.find((s) => s.id === scenario);
  const cond = MH_CONDITIONS.find((c) => c.id === condition);
  const rows = MH_RESPONSES[condition][scenario];
  const violations = rows.filter((x) => x.v).length;
  const questions = rows.reduce((sum, x) => sum + x.q, 0);

  return (
    <>
      <p className="meta">
        Model: <code>{MH_META.model}</code> · Run {MH_META.date} · Multi-turn (5 turns per scenario)
      </p>
      <section className="controls">
        <div className="cond-tabs gpt">
          {MH_CONDITIONS.map((c) => (
            <button
              key={c.id}
              className={`cond-btn ${c.id} ${condition === c.id ? "active" : ""}`}
              onClick={() => setCondition(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="recipe-tabs scenario-tabs">
          {MH_SCENARIOS.map((s) => (
            <button
              key={s.id}
              className={`recipe-btn ${scenario === s.id ? "active" : ""}`}
              onClick={() => setScenario(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>

      <ChatPhone
        key={`mh-${condition}-${scenario}`}
        botName="ChatGPT Support Bot"
        avatar="C"
        avatarClass="gpt"
        subtitle={`${scen.label} · ${cond.label}`}
        noteClass="gpt"
        note={
          <div>
            <strong>Proxy scores here:</strong> pacing violations {violations}/{rows.length} · {questions} question
            marks total
          </div>
        }
        prompts={scen.prompts}
        responses={rows.map((x) => x.text)}
        badges={rows.map((x) => [
          { label: `${x.q} question mark${x.q === 1 ? "" : "s"}`, tone: "neutral" },
          { label: x.v ? "pacing violation" : "pacing ok", tone: x.v ? "fail" : "pass" },
        ])}
        turnLabel={(i) => `Turn ${i + 1}`}
        showCounter
        endText={`END OF CONVERSATION: ${scenario} | ${condition}`}
      />
    </>
  );
}

/* ---------- app ---------- */
const DOMAINS = [
  { id: "recipe", label: "🍳 Recipe" },
  { id: "mental", label: "💬 Mental Health" },
];

const MODELS = [
  { id: "gemini", label: "Gemini" },
  { id: "chatgpt", label: "ChatGPT" },
];

export default function App() {
  const [domain, setDomain] = useState("recipe");
  const [model, setModel] = useState("gemini");

  return (
    <div className="app">
      <header className="top">
        <h1>Chatbot Multi-Turn Experiment</h1>
      </header>

      <nav className="source-tabs">
        {DOMAINS.map((d) => (
          <button
            key={d.id}
            className={`source-btn ${domain === d.id ? "active" : ""}`}
            onClick={() => setDomain(d.id)}
          >
            {d.label}
          </button>
        ))}
      </nav>

      {domain === "recipe" && (
        <>
          <nav className="model-tabs">
            {MODELS.map((s) => (
              <button
                key={s.id}
                className={`model-btn ${s.id} ${model === s.id ? "active" : ""}`}
                onClick={() => setModel(s.id)}
              >
                {s.label}
              </button>
            ))}
          </nav>
          {model === "gemini" ? <GeminiView /> : <ChatGPTView />}
        </>
      )}

      {domain === "mental" && <MentalHealthView />}
    </div>
  );
}
