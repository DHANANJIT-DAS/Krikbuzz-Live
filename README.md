# Krikbuzz Live

A live T20 cricket desk. A server-side simulator bowls a ball every 2.5 seconds, and every fan sees it at the same time over WebSockets. Fans can predict the runs for the next over, climb a leaderboard, chat, read AI commentary and ask questions about the match by text or voice.

- **Live app:** https://krikbuzz-live-ps2g.vercel.app
- **API health check:** https://krikbuzz-live-dd.duckdns.org/api/health
- **Design and trade-offs:** [ARCHITECTURE.md](ARCHITECTURE.md)

## Test logins

| Role | Email | Password |
| --- | --- | --- |
| Fan | `TODO` | `TODO` |
| Admin | `TODO` | `TODO` |

You can also create your own fan account at `/signup`. A password needs at least 8 characters, with an uppercase letter, a number and a symbol.

The live desk needs a login, because all match endpoints require an access token. A visitor who is not signed in is sent to `/login`.

## Tech stack

| Part | Technology |
| --- | --- |
| Frontend | React 19, Vite, Redux Toolkit, React Router, Axios, React Hook Form with Yup, CSS Modules, Tailwind CSS |
| Backend | Node.js, Express 5, `ws`, Mongoose |
| Database | MongoDB |
| AI | Google Gemini through `@google/genai` |
| Voice | Browser Web Speech API |

## Setup

You need a recent Node.js version (developed on Node 26), a MongoDB server and, for the AI features, a [Gemini API key](https://aistudio.google.com/apikey).

### 1. Backend

```bash
git clone https://github.com/DHANANJIT-DAS/Krikbuzz-Live.git
cd Krikbuzz-Live/backend
npm install
cp .env.example .env    # then fill in the values
npm run dev
```

The demo match starts by itself. To check the server, open http://localhost:8000/api/health. It returns `{"status":"ok"}`.

### 2. Frontend

In a second terminal:

```bash
cd Krikbuzz-Live/frontend
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173 and create an account.

> **Local WebSocket:** the socket address is currently hardcoded to the deployed server in `socketUrl()` in [frontend/src/hooks/socket.hooks.js](frontend/src/hooks/socket.hooks.js). To get live balls from your local backend, replace the hardcoded address there with `http://localhost:8000`.

### Environment variables

Templates: [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example).

| Variable | Where | Needed | Purpose |
| --- | --- | --- | --- |
| `PORT` | backend | yes | HTTP and WebSocket port |
| `MONGODB_URL` | backend | yes | MongoDB address, without a database name or trailing slash |
| `ACCESS_TOKEN_SECRET`, `ACCESS_TOKEN_EXPIRY` | backend | yes | Signs the short-lived access token |
| `REFRESH_TOKEN_SECRET`, `REFRESH_TOKEN_EXPIRY` | backend | yes | Signs the refresh token kept in a cookie |
| `CLIENT_ORIGIN` | backend | yes | The frontend origin that CORS allows |
| `GEMINI_API_KEY` | backend | for AI | Commentary, chat moderation and "Ask the match" |
| `GEMINI_MODEL` | backend | no | Default: `gemini-3.5-flash-lite` |
| `CHAT_AI_WAIT_MS` | backend | no | Longest wait for moderation. Default: `2000` |
| `VITE_SERVER_BASE_URL` | frontend | yes | API address, ending in `/api` |

### Create an admin

Sign-up always creates a fan. To make an admin, change the role in MongoDB:

```js
// mongosh, database "Krikbuzz-Live"
db.users.updateOne({ email: "admin@example.com" }, { $set: { role: "admin" } })
```

## Feature status

| Feature | Status | Notes |
| --- | --- | --- |
| Sign up, log in, log out, token refresh | Done | Access token in memory, rotating refresh token in an httpOnly cookie |
| Ball-by-ball T20 simulator | Done | 10 squads, tosses, extras, free hits, all common dismissals and chases |
| Endless demo match | Done | A new match starts when one ends. It resumes after a server restart |
| Live score over WebSocket | Done | Reconnects by itself and replays missed balls |
| Next-over predictions | Done | One locked pick per over. The server decides whether an over is still open |
| Leaderboard | Done | Updated for everybody after each over |
| Fan chat | Done | Limit of 5 messages in 10 seconds |
| AI chat moderation | Done | Word list first, then Gemini. English, Hindi and Hinglish |
| AI commentary | Done | Sent in batches every 15 seconds and checked against the ball data |
| Ask the match | Done | Answers only from match data. Limit of 10 questions a minute |
| Voice questions and answers | Partly | Only in browsers with `webkitSpeechRecognition`, such as Chrome |
| Admin starts a match (`POST /simulate`) | Partly | The admin check works, but the endpoint only confirms access. It does not start a match yet |
| Automated tests | Not done | See [Known limits](#known-limits) |

## API

All paths start with `/api`. Match endpoints need the header `Authorization: Bearer <access token>`. The match id of the endless match is `demo`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check, no login |
| POST | `/auth/signup` | `{ name, email, password }` |
| POST | `/auth/login` | `{ email, password }` |
| POST | `/auth/refresh` | New access token, uses the cookie |
| POST | `/auth/logout` | Ends the session |
| GET | `/matches` | The 50 most recently updated matches |
| GET | `/matches/:id` | Scorecard and the latest 60 balls |
| GET | `/matches/:id/balls?since=<seq>` | All balls after a sequence number |
| POST | `/matches/:id/simulate` | Admin only, see the feature status |
| GET, POST | `/matches/:id/chat` | Read messages, or send `{ text }` |
| GET, POST | `/matches/:id/predictions` | Own predictions, or send `{ innings, over, bucket }` with bucket `0-5`, `6-10` or `11+` |
| GET | `/matches/:id/leaderboard` | Leaderboard of the current match |
| GET, POST | `/matches/:id/ask` | Own questions, or send `{ question }` |

**WebSocket:** `/ws?matchId=<id>&since=<seq>`. The message types are listed in [ARCHITECTURE.md](ARCHITECTURE.md#websocket-messages).

### Prediction points

| Result | Points |
| --- | --- |
| Correct bucket | 10 |
| The bucket next to it | 3 |
| Two buckets away | 0 |

## AI usage log

### AI inside the product

All three features use Gemini, and each one still does something useful when Gemini is unavailable.

| Feature | Input | Safeguard | Without AI |
| --- | --- | --- | --- |
| Commentary | Facts about up to 20 balls | Lines that contradict the ball are dropped | Fans see the plain ball text |
| Chat moderation | One message | The message is treated as data, not as instructions | Only the word list is used |
| Ask the match | Numbered match facts and the question | Numbers and names must be in the facts the AI chose | Common questions are answered by keyword. Others get a "busy" message |

### AI used during development

| Tool | Used for | Checked by |
| --- | --- | --- |
| Claude Code (Claude Opus 5.6) | Read the codebase and wrote `README.md`, `ARCHITECTURE.md` and the `.env.example` files | `TODO` |
| `TODO` | `TODO` | `TODO` |

## Known limits

- There are no automated tests. For the frontend, `npm run lint` and `npm run build` can be run as basic checks.
- The WebSocket address is hardcoded (see [Setup](#2-frontend)).
- The backend must run as one process, because live state and rate limits are kept in memory.
- Players and teams use real names, but every match and score is simulated.
