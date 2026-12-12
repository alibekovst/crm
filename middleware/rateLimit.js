// 429: ограничение количества запросов к API с одного адреса.
// Например, не больше 30 запросов за 10 секунд.
const config = require("../config");
const { AppError } = require("../errors/AppError");

const hits = new Map();   // ip -> массив времён запросов

module.exports = function rateLimit(request, response, next) {
    const { windowMs, max } = config.rateLimit;
    const now = Date.now();
    const ip = request.ip;
    const recent = (hits.get(ip) || []).filter(time => now - time < windowMs);
    recent.push(now);
    hits.set(ip, recent);

    if (recent.length > max) {
        const retryAfter = Math.ceil((windowMs - (now - recent[0])) / 1000);
        response.set("Retry-After", String(retryAfter));
        return next(new AppError("TOO_MANY_REQUESTS", { limit: max, windowSeconds: windowMs / 1000, retryAfterSeconds: retryAfter }));
    }
    next();
};
