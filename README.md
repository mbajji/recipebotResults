# Cooking Chatbot Experiment — Mock Chat Replay

A React app that replays the predefined Gemini (`gemini-3.8-flash`) conversations from the experiment as a texting-style chat.

- **3 condition buttons:** Pacing Only, Humor Only, Combined
- **3 recipes:** Pasta, Salad, Sandwich (each is its own 15-turn conversation)
- Each turn, the dropdown offers only the next scripted user message. Press **Send** to see Gemini's recorded reply.
- **Show full transcript** reveals every turn at once. **Restart** starts the conversation over.

All transcript data lives in `src/data.js`.

## Run

Requires [Node.js](https://nodejs.org) 18+.

```
npm install
npm run dev
```

Then open the URL it prints (usually http://localhost:5173).
