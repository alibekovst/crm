// ===== Лаба 9. Authorization Middleware — «что тебе можно?» =====
// Ставится ПОСЛЕ authenticate: к этому моменту req.user уже известен.
// authorize("admin")             — только администратор
// authorize("admin", "customer") — любой вошедший с одной из ролей
// Если роли не хватает — 403 Forbidden.
const { AppError } = require("../errors/AppError");

function authorize(...allowedRoles) {
    return function (request, response, next) {
        if (!request.user) return next(new AppError("AUTH_REQUIRED"));     // забыли поставить authenticate

        if (!allowedRoles.includes(request.user.role)) {
            return next(new AppError("FORBIDDEN",
                { required: allowedRoles, current: request.user.role },
                `Недостаточно прав: нужна роль «${allowedRoles.join("» или «")}», у вас «${request.user.role}»`));
        }
        next();
    };
}

module.exports = authorize;
