const MAX_MESSAGES = 5;
const WINDOW_MS = 10_000;

const sentTimes = new Map();

export function chatLimit(req, res, next) {
    const userId = String(req.user._id);
    const now = Date.now();
    const recent = (sentTimes.get(userId) ?? []).filter((time) => now - time < WINDOW_MS);

    if (recent.length >= MAX_MESSAGES) {
        const seconds = Math.ceil((recent[0] + WINDOW_MS - now) / 1000); // when the oldest one leaves the window
        res.set("Retry-After", String(seconds));
        return res.status(429).json({ 
            message: `Slow down. You can send again in ${seconds} s.` 
        });
    }

    sentTimes.set(userId, [...recent, now]);
    next();
}


setInterval(() => {
    const now = Date.now();
    for (const [userId, times] of sentTimes) {
        if (now - times.at(-1) >= WINDOW_MS) sentTimes.delete(userId);
    }
}, 60_000).unref();
