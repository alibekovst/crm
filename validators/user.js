// ===== Лаба 9. Проверка данных регистрации, входа и профиля =====
// По заданию неверные данные при регистрации -> 400 Bad Request (код AUTH_VALIDATION_ERROR)
const { Checker } = require("./Checker");
const { roles } = require("../models/User");

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-zа-я]{2,}$/i;

function checkName(c, value) {
    const name = String(value ?? "").trim();
    if (!name) c.add("name", "range", "Имя обязательно");
    else if (name.length < 2 || name.length > 60) c.add("name", "range", "Имя: от 2 до 60 символов");
    return name;
}

function checkPassword(c, value, field = "password") {
    if (value === undefined || value === "") { c.add(field, "range", "Пароль обязателен"); return ""; }
    if (typeof value !== "string") { c.add(field, "type", "Пароль должен быть строкой"); return ""; }
    // bcrypt учитывает только первые 72 байта, поэтому длиннее не разрешаем
    if (value.length < 6 || Buffer.byteLength(value) > 72) c.add(field, "range", "Пароль: от 6 до 72 символов");
    return value;
}

// регистрация: name, email, password обязательны, role — необязательна
function validateRegister(body) {
    const c = new Checker();
    const data = {};
    data.name = checkName(c, body.name);

    data.email = String(body.email ?? "").trim().toLowerCase();
    if (!data.email) c.add("email", "range", "Email обязателен");
    else if (!EMAIL.test(data.email)) c.add("email", "syntax", "Неверный формат email, пример: name@mail.kz");

    data.password = checkPassword(c, body.password);

    data.role = body.role === undefined || body.role === "" ? "customer" : body.role;
    if (!roles[data.role]) c.add("role", "range", "Роль может быть только: " + Object.keys(roles).join(", "));

    c.throwIfErrors("AUTH_VALIDATION_ERROR");
    return data;
}

// вход: только проверяем, что поля заполнены (правильность пароля проверит bcrypt)
function validateLogin(body) {
    const c = new Checker();
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!email) c.add("email", "range", "Введите email");
    const password = typeof body.password === "string" ? body.password : "";
    if (!password) c.add("password", "range", "Введите пароль");
    c.throwIfErrors("AUTH_VALIDATION_ERROR");
    return { email, password };
}

// свой профиль: можно поменять имя и (по желанию) пароль
function validateProfile(body) {
    const c = new Checker();
    const data = { name: checkName(c, body.name) };
    if (body.newPassword) {
        data.newPassword = checkPassword(c, body.newPassword, "newPassword");
        if (!body.currentPassword) c.add("currentPassword", "range", "Для смены пароля введите текущий пароль");
        data.currentPassword = String(body.currentPassword || "");
    }
    c.throwIfErrors("AUTH_VALIDATION_ERROR");
    return data;
}

module.exports = { validateRegister, validateLogin, validateProfile };
