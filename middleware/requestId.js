// Каждому запросу даём короткий уникальный номер (request ID).
// По нему ошибку из ответа клиента можно найти в журнале ошибок.
const crypto = require("crypto");

module.exports = function requestId(request, response, next) {
    request.id = crypto.randomUUID().slice(0, 8);
    response.set("X-Request-Id", request.id);
    next();
};
