// Для страниц с html-формами (задачи, сделки): ожидаемую ошибку показываем прямо над формой,
// а неожиданные (500, 503) и «не найдено» (404) отдаём в общий обработчик ошибок.
const { AppError } = require("../errors/AppError");
const { ruleNames } = require("../validators/Checker");
const { logError } = require("../middleware/errorHandler");

function formError(err, response, next, view, model) {
    if (!(err instanceof AppError) || err.status >= 500 || err.status === 404) return next(err);
    logError(err, response.req);      // ошибку в форме тоже пишем в журнал
    const fields = Array.isArray(err.details)
        ? err.details.map(d => ({ ...d, ruleName: ruleNames[d.rule] || d.rule }))
        : [];
    response.status(err.status).render(view, {
        ...model,
        error: { status: err.status, code: err.code, message: err.message, fields, requestId: response.req.id }
    });
}

module.exports = { formError };
