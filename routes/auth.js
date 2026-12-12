// ===== Лаба 9. Регистрация, вход, профиль, управление пользователями =====
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const config = require("../config");
const { User, roles } = require("../models/User");
const { AppError } = require("../errors/AppError");
const { validateRegister, validateLogin, validateProfile } = require("../validators/user");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const asyncHandler = require("../middleware/asyncHandler");

const router = express.Router();

const ok = (response, data, status = 200) => response.status(status).send({ success: true, data });

// ---------- 1. Регистрация: POST /api/register (доступна всем) ----------
router.post("/register", asyncHandler(async function (request, response) {
    // проверяем, что name, email, password заполнены и email правильный -> иначе 400
    const data = validateRegister(request.body || {});

    // email уже зарегистрирован? -> 409
    if (await User.exists({ email: data.email })) {
        throw new AppError("EMAIL_TAKEN", { field: "email" });
    }

    // хэшируем пароль: в базу попадает только хэш, сам пароль нигде не хранится
    const hash = await bcrypt.hash(data.password, config.bcryptRounds);

    // ВАЖНО: роль от клиента не доверяем. Новый пользователь всегда customer,
    // admin назначает только администратор (PATCH /api/users/:id/role) или сервер при запуске
    const user = await User.create({ name: data.name, email: data.email, password: hash, role: "customer" });

    const result = { user };
    if (data.role !== "customer") {
        result.note = `Роль «${data.role}» при регистрации не выдаётся. Вы зарегистрированы как customer, роль admin назначает администратор.`;
    }
    ok(response, result, 201);
}));

// ---------- 2. Вход: POST /api/login (доступен всем) ----------
router.post("/login", asyncHandler(async function (request, response) {
    const { email, password } = validateLogin(request.body || {});     // пустые поля -> 400

    // ищем по email; .select("+password") — достаём хэш, который обычно скрыт
    const user = await User.findOne({ email }).select("+password");

    // сравниваем введённый пароль с хэшем. Для «нет такого email» и «неверный пароль»
    // ответ одинаковый — чтобы по ответу нельзя было узнать, какие email зарегистрированы
    const correct = user ? await bcrypt.compare(password, user.password) : false;
    if (!correct) throw new AppError("INVALID_CREDENTIALS");            // 401

    // создаём JWT: внутри id, имя и роль, подписываем секретным ключом
    const token = jwt.sign(
        { id: user.id, name: user.name, role: user.role },
        config.jwt.secret,
        { expiresIn: config.jwt.expiresIn }
    );

    ok(response, { token, tokenType: "Bearer", expiresIn: config.jwt.expiresIn, user });
}));

// ---------- 4. Профиль: GET /api/profile (только после входа) ----------
router.get("/profile", authenticate, asyncHandler(async function (request, response) {
    const user = await User.findById(request.user.id);
    ok(response, user);
}));

// свой профиль может менять любой вошедший — это «свои» действия customer
router.put("/profile", authenticate, asyncHandler(async function (request, response) {
    const data = validateProfile(request.body || {});
    const user = await User.findById(request.user.id).select("+password");

    user.name = data.name;
    if (data.newPassword) {
        if (!(await bcrypt.compare(data.currentPassword, user.password))) {
            throw new AppError("WRONG_PASSWORD", { field: "currentPassword" });
        }
        user.password = await bcrypt.hash(data.newPassword, config.bcryptRounds);
    }
    await user.save();
    ok(response, user);
}));

// ---------- Управление пользователями (только admin) ----------

// список пользователей
router.get("/users", authenticate, authorize("admin"), asyncHandler(async function (_, response) {
    ok(response, await User.find({}).sort({ createdAt: 1 }));
}));

async function findUserOrFail(id) {
    if (!mongoose.isValidObjectId(id)) throw new AppError("INVALID_ID", { id });
    const user = await User.findById(id);
    if (!user) throw new AppError("USER_NOT_FOUND", { id });
    return user;
}

// надёжный способ назначить роль: только администратор меняет роль другому пользователю
router.patch("/users/:id/role", authenticate, authorize("admin"), asyncHandler(async function (request, response) {
    const role = request.body && request.body.role;
    if (!roles[role]) {
        throw new AppError("AUTH_VALIDATION_ERROR", [{ field: "role", rule: "range", message: "Роль может быть только: " + Object.keys(roles).join(", ") }], "Неверная роль");
    }
    const user = await findUserOrFail(request.params.id);
    // админ не может снять роль с самого себя — иначе система может остаться без администратора
    if (user.id === request.user.id && role !== "admin") throw new AppError("LAST_ADMIN");

    user.role = role;
    await user.save();
    ok(response, user);
}));

// удалить пользователя
router.delete("/users/:id", authenticate, authorize("admin"), asyncHandler(async function (request, response) {
    const user = await findUserOrFail(request.params.id);
    if (user.id === request.user.id) throw new AppError("LAST_ADMIN");
    await user.deleteOne();
    ok(response, user);
}));

module.exports = router;
