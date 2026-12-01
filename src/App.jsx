import { useEffect, useRef, useState } from "react";
import { CONDITIONS, RECIPES, RESPONSES, META, FINDINGS, userPrompts } from "./data.js";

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
        const bullet = line.match(/^(\s*)\*\s+(.*)$/);
        const numbered = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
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
              <span className="marker">{numbered[2]}.</span>
              <span>{renderInline(numbered[3], `${bi}-${li}`)}</span>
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

/* ---------- app ---------- */
export default function App() {
  const [condition, setCondition] = useState(CONDITIONS[0].id);
  const [recipe, setRecipe] = useState(RECIPES[0].id);
  const [turn, setTurn] = useState(0); // number of completed turns
  const [pending, setPending] = useState(null); // user msg waiting for reply
  const [selected, setSelected] = useState("");
  const [showSystem, setShowSystem] = useState(false);
  const [excerpt, setExcerpt] = useState(0);
  const chatRef = useRef(null);
  const timerRef = useRef(null);

  const finding = FINDINGS.find((f) => f.id === condition);
  const isFick = Boolean(finding);
  const ex = isFick ? finding.excerpts[excerpt] ?? finding.excerpts[0] : { turn: 1 };
  const fIdx = ex.turn - 1;
  const prompts = isFick ? [userPrompts(ex.recipe)[fIdx]] : userPrompts(recipe);
  const responses = isFick ? [RESPONSES[ex.recipe][ex.condition][fIdx]] : RESPONSES[recipe][condition];
  const turnOffset = isFick ? fIdx : 0;
  const total = prompts.length;
  const sourceCond = CONDITIONS.find((c) => c.id === (isFick ? ex.condition : condition));
  const cond = isFick ? { ...sourceCond, label: finding.label } : sourceCond;
  const rec = RECIPES.find((r) => r.id === (isFick ? ex.recipe : recipe));
  const exLabel = (e) =>
    `${RECIPES.find((r) => r.id === e.recipe).emoji} ${RECIPES.find((r) => r.id === e.recipe).label} · ${
      CONDITIONS.find((c) => c.id === e.condition).label
    } · T${e.turn}`;
  const finished = turn >= total && pending === null;

  const reset = () => {
    clearTimeout(timerRef.current);
    setTurn(0);
    setPending(null);
    setSelected("");
  };

  useEffect(reset, [condition, recipe, excerpt]);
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
    messages.push({ role: "user", text: prompts[i], turn: i + 1 + turnOffset });
    messages.push({ role: "bot", text: responses[i], turn: i + 1 + turnOffset });
  }
  if (pending !== null)
    messages.push({ role: "user", text: prompts[pending], turn: pending + 1 + turnOffset });

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Cooking Chatbot Multi-Turn Experiment</h1>
          <p className="meta">
            Model: <code>{META.model}</code> · Run {META.date} · Predefined replay
          </p>
        </div>
      </header>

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
        {!isFick && <div className="recipe-tabs">
          {RECIPES.map((r) => (
            <button
              key={r.id}
              className={`recipe-btn ${recipe === r.id ? "active" : ""}`}
              onClick={() => setRecipe(r.id)}
            >
              <span>{r.emoji}</span> {r.label}
            </button>
          ))}
        </div>}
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

      <main className="phone">
        <div className="chat-header">
          <div className="avatar">G</div>
          <div className="chat-title">
            <strong>Gemini Cooking Guide</strong>
            <span>
              {isFick
                ? `${cond.label} · from ${rec.label} · ${sourceCond.label} · Turn ${ex.turn}`
                : `${rec.label} · ${cond.label}`}
            </span>
          </div>
          {!isFick && (
            <div className="turn-count">
              Turn {Math.min(turn + (pending !== null ? 1 : 0), total)}/{total}
            </div>
          )}
        </div>

        <button className="system-toggle" onClick={() => setShowSystem((s) => !s)}>
          {showSystem ? "▾" : "▸"} System prompt
        </button>
        {showSystem && <pre className="system-prompt">{cond.system}</pre>}
        {isFick && (
          <div className={`fick-note ${finding.id}`}>
            <div>
              <strong>Finding:</strong> {finding.description}
            </div>
            <div className="fick-example">
              <strong>This example:</strong> {ex.note}
            </div>
          </div>
        )}

        <div className="chat" ref={chatRef}>
          {messages.length === 0 && (
            <div className="empty">Pick the message from the dropdown below to start the conversation.</div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`row ${m.role}`}>
              {m.role === "user" && <div className="turn-tag">Turn {m.turn}</div>}
              <div className={`bubble ${m.role}`}>
                {m.role === "bot" ? <Markdown text={m.text} /> : m.text}
              </div>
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
          {finished && (
            <div className="end">
              {isFick
                ? `EXCERPT: ${ex.recipe} | ${ex.condition} | turn ${ex.turn}`
                : `END OF CONVERSATION: ${recipe} | ${condition}`}
            </div>
          )}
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
                <option value="">
                  {pending !== null ? "Gemini is typing…" : "Choose your message…"}
                </option>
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
    </div>
  );
}
