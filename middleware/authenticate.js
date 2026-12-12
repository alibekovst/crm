// ===== Лаба 9. Authentication Middleware — «кто ты?» =====
// 1) берёт токен из заголовка Authorization: Bearer <токен>
// 2) проверяет, что токен есть
// 3) проверяет подпись JWT секретным ключом (подделанный или просроченный токен не пройдёт)
// 4) кладёт данные пользователя в req.user
// 5) если токена нет или он недействителен — 401 Unauthorized
const jwt = require("jsonwebtoken");
const config = require("../config");
const { User } = require("../models/User");
const { AppError } = require("../errors/AppError");

async function authenticate(request, response, next) {
    // 1. токен из заголовка
    const header = request.get("Authorization") || "";
    const [type, token] = header.split(" ");

    // 2. токен есть?
    if (type !== "Bearer" || !token) return next(new AppError("AUTH_REQUIRED"));

    // 3. подпись и срок действия
    let payload;
    try {
        payload = jwt.verify(token, config.jwt.secret);
    } catch (err) {
        if (err.name === "TokenExpiredError") return next(new AppError("TOKEN_EXPIRED"));
        return next(new AppError("INVALID_TOKEN"));      // подпись не сошлась, токен испорчен
    }

    // пользователь мог быть удалён или ему поменяли роль — берём свежие данные из базы
    try {
        const user = await User.findById(payload.id);
        if (!user) return next(new AppError("INVALID_TOKEN", { reason: "user deleted" }));

        // 4. данные пользователя -> req.user
        request.user = { id: user.id, name: user.name, email: user.email, role: user.role };
        next();
    } catch (err) {
        next(err);
    }
}

module.exports = authenticate;
