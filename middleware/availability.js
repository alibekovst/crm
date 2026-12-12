// 503: сервис временно недоступен.
// 1) включён режим технических работ (включает администратор)
// 2) потеряно подключение к MongoDB
const mongoose = require("mongoose");
const { AppError } = require("../errors/AppError");

module.exports = function availability(request, response, next) {
    // управление режимом работ и страница лабы должны работать всегда
    if (request.path.startsWith("/api/admin") || request.path === "/api/login" || request.path === "/lab8") return next();

    if (request.app.locals.maintenance) {
        response.set("Retry-After", "60");
        return next(new AppError("MAINTENANCE"));
    }
    if (mongoose.connection.readyState !== 1) {
        response.set("Retry-After", "30");
        return next(new AppError("DATABASE_UNAVAILABLE", { database: "MongoDB" }));
    }
    next();
};
