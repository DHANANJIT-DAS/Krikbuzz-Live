# Architecture

Krikbuzz Live has a React single-page app, one Node.js process and a MongoDB database. The Node.js process does three jobs: it serves the REST API, runs the match simulator and pushes live updates over WebSockets.

For setup and the endpoint list, see [README.md](README.md).

## System diagram

```mermaid
flowchart LR
    subgraph Browser
        UI[React pages] <--> Store[Redux store]
    end

    Vercel[Vercel<br/>static files]

    subgraph Node["Node.js process"]
        API[Express REST API]
        WS[WebSocket server]
        Bus((Event bus))
        Sim[Match simulator]
        Pred[Prediction service]
        Comm[Commentary service]
    end

    DB[(MongoDB)]
    AI[Gemini API]

    Vercel -->|app files| UI
    Store -->|HTTPS| API
    WS -->|live messages| Store

    Sim -->|1. save ball| DB
    Sim -->|2. ball| Bus
    Bus --> WS
    Bus --> Pred
    Bus --> Comm
    Pred -->|leaderboard| Bus
    Comm -->|commentary| Bus
    API -->|chat| Bus

    API <--> DB
    Pred <--> DB
    Comm --> DB
    API -->|moderation, questions| AI
    Comm -->|batches of balls| AI
```

The frontend is on Vercel and the backend is on its own host. The browser opens the WebSocket directly to the backend.

## Code map

| Path | Responsibility |
| --- | --- |
| `backend/index.js` | Start order: database, predictions, commentary, demo match, HTTP server |
| `backend/app.js` | Express app, CORS, routes, error handler |
| `backend/ball-simulator/simulator/` | Match logic, with no database or network code |
| `backend/ball-simulator/runSimulator.js` | Connects the simulator to MongoDB and the event bus |
| `backend/socket/match.socket.js` | WebSocket server and the event bus |
| `backend/services/` | Listeners that score predictions and request commentary |
| `backend/ai-commentary/`, `ai-moderation/`, `ask-ai/` | One Gemini integration each, with its own checks |
| `backend/controllers/`, `routes/`, `middlewares/`, `models/` | REST layer and data layer |
| `frontend/src/features/` | Redux slices and API calls, one folder per feature |
| `frontend/src/hooks/` | WebSocket connection and voice |
| `frontend/src/components/dashboard/` | The panels of the live desk |

## Main flows

### One ball

```mermaid
sequenceDiagram
    participant S as Simulator
    participant D as MongoDB
    participant B as Event bus
    participant P as Predictions
    participant W as WebSocket server
    participant F as Fans

    S->>S: Draw a random outcome
    S->>S: Apply the rules to a copy of the state
    S->>D: Save the ball, then the match state
    Note over S,D: If saving fails, the same ball is tried again
    S->>B: ball
    B->>W: ball
    W->>F: ball and scorecard
    B->>P: ball
    opt The over is finished
        P->>D: Score the predictions of this over
        P->>B: leaderboard
        B->>W: leaderboard
        W->>F: leaderboard
    end
```

**Random and rules are separate.** `nextOutcome()` makes the random choices, and `applyBall()` applies the rules without any randomness. The outcome is stored with each ball. If the server stops after saving a ball but before saving the match state, it replays the stored outcomes at the next start and reaches the same state.

**Realistic numbers.** The probabilities depend on the phase (powerplay, middle, death) and the batting position. They are adjusted for the pitch, the wickets lost and the required run rate.

### Joining and reconnecting

1. The page loads the scorecard and the latest 60 balls over REST.
2. It opens the WebSocket with `since=<last sequence number>`.
3. The server replays the missed balls (150 at most), then sends the scorecard. Messages that arrive during the replay wait in a queue.
4. The client ignores any ball whose sequence number it already has.

If the connection drops, the client retries after 0.5 seconds and doubles the wait up to 10 seconds, with some random variation. It also reconnects when a live match is silent for 12 seconds. The server pings every 30 seconds and closes dead connections.

### Predictions

- The scorecard includes `openOver`, the earliest over that can still be predicted. The server checks it again when a prediction arrives, so a slow or modified client cannot predict an over that has started.
- A unique index allows one prediction per fan and over.
- At startup, the server scores overs that finished but were not scored before it stopped.

### Authentication

- The access token is kept only in the Redux store and sent as a `Bearer` header.
- The refresh token is in an httpOnly cookie. Each refresh replaces it. If an old token is used again, the session is ended.
- When a request gets a 401, Axios refreshes the token once and repeats the request. Other failed requests wait for the same refresh.
- The WebSocket receives the access token through the subprotocol header, so it does not appear in the URL. Without a valid token, the socket joins as a read-only guest.
- The admin role is read from the database on each admin request, so a role change applies immediately.

## AI design

The AI never decides the score or the result, and its text is not trusted without a check.

| Feature | Flow |
| --- | --- |
| **Commentary** | Balls are collected and sent in one call every 15 seconds, only while somebody is watching. A line is dropped if it contains digits, claims something the ball data does not support, or names a bowler or striker from another ball in the batch. The ball itself is never delayed. After a failure, the wait grows up to 5 minutes. |
| **Moderation** | A word list blocks clear abuse, and a list of harmless words skips the AI for simple messages. Other messages go to Gemini. If it needs more than 2 seconds, the message is shown and removed later if it is judged abusive. |
| **Ask the match** | The server turns the match state into numbered facts. Gemini chooses the relevant facts and writes a short answer. If a number or name is not supported by the chosen facts, the fan sees the facts instead of the answer. |

## Data model

```mermaid
erDiagram
    USER ||--o{ PREDICTION : makes
    USER ||--o{ MESSAGE : writes
    USER ||--o{ QUESTION : asks
    MATCHSTATE ||--o{ BALL : contains
    MATCHSTATE ||--o{ PREDICTION : "is about"
    MATCHSTATE ||--o{ MESSAGE : "is about"
    MATCHSTATE ||--o{ QUESTION : "is about"

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string refreshToken
        string role "fan or admin"
    }
    MATCHSTATE {
        string matchId UK
        object state "teams, innings, toss, result, seq, cycle"
    }
    BALL {
        string matchId
        number seq "unique in a match"
        number cycle
        number innings
        number over
        object runs
        object wicket
        object score
        object commentary
        object outcome "used for recovery"
    }
    PREDICTION {
        string matchId
        number cycle
        number innings
        number over
        ObjectId userId
        string bucket
        number points "null until scored"
    }
    MESSAGE {
        string matchId
        ObjectId userId
        string name
        string text
        boolean removed
    }
    QUESTION {
        string matchId
        ObjectId userId
        string question
        string answer
    }
    TEAM {
        string code UK
        string name
        array players
    }
```

- **`matchId`** is a text key, not an ObjectId reference. The endless match is always `demo`.
- **`seq`** increases by one for each ball and never restarts. It is used for ordering, replay and duplicate checks.
- **`cycle`** counts the matches played under one `matchId`. It keeps the leaderboards of different demo matches apart.
- **Team** is only for extra teams. The 10 standard squads are in `teams.js`.

### Indexes and expiry

| Collection | Index | Demo data expires after |
| --- | --- | --- |
| Ball | Unique `matchId, seq`; also `matchId, cycle, seq` | 2 hours |
| Prediction | Unique `matchId, cycle, innings, over, userId` | 24 hours |
| Question | `matchId, userId, createdAt` | 24 hours |
| Message | `matchId, createdAt, _id` | Never |

## WebSocket messages

All messages go from the server to the client. Fans send chat, predictions and questions over REST, so those requests use the same authentication and validation as the rest of the API.

| Type | Sent when | Main content |
| --- | --- | --- |
| `ball` | A ball is bowled or replayed | The full ball |
| `scorecard` | After each ball and after connecting | `matchScore`, `fansCount` |
| `commentary` | AI lines are ready | `lines: [{ seq, commentary }]` |
| `leaderboard` | An over is finished | Result of the over and `rows` |
| `chat` | A message is posted | The message |
| `chatRemoved` | Moderation removes a message | `_id` |

## Trade-offs

| Decision | Benefit | Cost |
| --- | --- | --- |
| One Node.js process with an in-memory event bus | Simple, fast and cheap to host | It cannot run as several instances. That would need a shared bus such as Redis, and one elected simulator |
| Save each ball before sending it | Fans never see a ball that can be lost | A slow database delays the match |
| Match state stored as one document | One read loads the whole match | It is rewritten after every ball, and MongoDB does not check its structure |
| Raw `ws` instead of Socket.IO | Small, with full control of replay | Reconnect and heartbeat code had to be written |
| REST for actions, WebSocket for updates | One place for authentication and validation | Two connections to manage |
| Commentary in batches | Far fewer AI calls, and the feed never waits | Commentary appears some seconds after the ball |
| Chat stays open when the AI is slow or down | A Gemini outage does not stop the chat | An abusive message can be visible for a short time, or stay if the AI check fails |
| Strict checks on AI answers | Invented facts are much less likely | Some correct lines are also dropped |
| Rate limits in memory | No extra service | They reset when the server restarts |
| One refresh token per user | Simple to revoke | Logging in on a second device ends the session on the first at its next refresh |

## Next steps

1. Connect `POST /api/matches/:id/simulate` to `startMatch()`, which already exists in `runSimulator.js`.
2. Add automated tests, first for `applyBall()`, the prediction points and the AI checks. The simulator accepts a seeded random generator, so matches can be repeated exactly.
3. Read the WebSocket address from an environment variable.
4. Move the event bus and rate limits to Redis to support more than one instance.
