// ===== Лаба 8. Единый обработчик ошибок =====
// Любая ошибка в любом маршруте попадает сюда. Здесь мы:
// 1) превращаем её в бизнес-ошибку с понятным кодом;
// 2) логируем с request ID (консоль + файл logs/errors.log + список на странице «Лаба 8»);
// 3) отвечаем клиенту в едином формате и не показываем внутренности сервера.
const fs = require("fs");
const path = require("path");
const { AppError } = require("../errors/AppError");

const LOG_FILE = path.join(__dirname, "..", "logs", "errors.log");
fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });   // создать папку logs, если её нет
const recentErrors = [];          // последние ошибки — для страницы «Лаба 8»

// ошибки библиотек (Express, Mongoose, MySQL, Sequelize) -> наши бизнес-ошибки
function toAppError(err) {
    if (err instanceof AppError) return err;

    // express.json() не смог разобрать тело запроса
    if (err.type === "entity.parse.failed") return new AppError("INVALID_JSON");

    // Mongoose: данные не прошли проверку схемы (уровень базы данных)
    if (err.name === "ValidationError" && err.errors) {
        const details = Object.values(err.errors).map(e => ({ field: e.path, rule: "db", message: e.message }));
        return new AppError("VALIDATION_ERROR", details);
    }
    if (err.name === "CastError") {
        return err.path === "_id" ? new AppError("INVALID_ID")
            : new AppError("VALIDATION_ERROR", [{ field: err.path, rule: "type", message: "Неверный тип значения" }]);
    }
    // MongoDB: нарушен уникальный индекс (email)
    if (err.code === 11000) {
        const inUsers = String(err.message).includes("users");
        return new AppError(inUsers ? "EMAIL_TAKEN" : "CLIENT_EMAIL_EXISTS", { field: "email" });
    }

    // Sequelize: проверка модели не пройдена
    if (err.name === "SequelizeValidationError") {
        const details = err.errors.map(e => ({ field: e.path, rule: "db", message: e.message }));
        return new AppError("VALIDATION_ERROR", details);
    }
    // MySQL: нарушено ограничение CHECK в таблице
    if (err.errno === 3819) return new AppError("VALIDATION_ERROR", [{ field: "title", rule: "db", message: "База данных отклонила значение (CHECK)" }]);

    // база данных недоступна
    const dbDown = ["ECONNREFUSED", "PROTOCOL_CONNECTION_LOST", "ETIMEDOUT"].includes(err.code)
        || ["SequelizeConnectionError", "SequelizeConnectionRefusedError", "MongoServerSelectionError", "MongoNetworkError", "MongoNotConnectedError"].includes(err.name);
    if (dbDown) return new AppError("DATABASE_UNAVAILABLE");

    // всё остальное — непредвиденная ошибка (TypeError и т.п.)
    const unexpected = new AppError("INTERNAL_ERROR");
    unexpected.expected = false;
    return unexpected;
}

function writeLog(entry, original) {
    const line = `[${entry.time}] [req:${entry.requestId}] ${entry.status} ${entry.code} ${entry.method} ${entry.url} — ${entry.message}`;
    console.log(line);

    let fileText = line + "\n";
    // для непредвиденных ошибок пишем полный стек — это видит только команда, не клиент
    if (!entry.expected) {
        console.log(original.stack);
        fileText += original.stack + "\n";
    }
    fs.appendFile(LOG_FILE, fileText, () => {});

    recentErrors.unshift(entry);
    if (recentErrors.length > 30) recentErrors.pop();
}

// клиент ждёт JSON (API) или страницу?
function wantsJson(request) {
    return request.originalUrl.startsWith("/api") || request.originalUrl.startsWith("/log/api")
        || (request.xhr || (request.get("Accept") || "").includes("application/json"));
}

// маршрут не найден
function notFound(request, response, next) {
    next(new AppError("ROUTE_NOT_FOUND", { url: request.originalUrl }));
}

// записать ошибку в журнал (используется и для ошибок в html-формах)
function logError(err, request) {
    const appError = toAppError(err);
    const entry = {
        time: new Date().toLocaleString("ru-RU"),
        requestId: request.id,
        status: appError.status,
        code: appError.code,
        method: request.method,
        url: request.originalUrl,
        message: appError.expected ? appError.message : `${err.name}: ${err.message}`,
        expected: appError.expected
    };
    writeLog(entry, err);
    return appError;
}

function errorHandler(err, request, response, next) {
    const appError = logError(err, request);

    response.status(appError.status);

    // единый формат ответа об ошибке
    const body = {
        success: false,
        error: {
            code: appError.code,
            message: appError.message,
            details: appError.details || {},
            requestId: request.id
        }
    };

    if (wantsJson(request)) return response.send(body);
    response.render("error", { title: `Ошибка ${appError.status}`, page: "", ...body.error, status: appError.status });
}

module.exports = { errorHandler, notFound, recentErrors, logError };
