const MAX_QUESTIONS = 10;
const WINDOW_MS = 60_000;

const askedTimes = new Map();

export function askLimit(req, res, next) {

    const userId = String(req.user._id);
    const now = Date.now();

    const recent = (askedTimes.get(userId) ?? []).filter((time) => now - time < WINDOW_MS);

    if (recent.length >= MAX_QUESTIONS) {
        const seconds = Math.ceil((recent[0] + WINDOW_MS - now) / 1000);
        res.set("Retry-After", String(seconds));
        return res.status(429).json({ 
            message: `That is a lot of questions. You can ask again in ${seconds} s.` 
        });
    }

    askedTimes.set(userId, [...recent, now]);
    next();
}

setInterval(() => {
    const now = Date.now();
    for (const [userId, times] of askedTimes) {
        if (now - times.at(-1) >= WINDOW_MS) askedTimes.delete(userId);
    }
}, 60_000).unref();
