// ===== Валидация клиента (MongoDB / Mongoose) =====
const { Checker } = require("./Checker");
const { statuses } = require("../models/Client");

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-zа-я]{2,}$/i;
const PHONE = /^\+7 ?\d{3} ?\d{3} ?\d{2} ?\d{2}$/;      // +7 701 111 22 33

function validateClient(body) {
    const c = new Checker();
    const data = {};

    // --- имя ---
    if (body.name !== undefined && typeof body.name !== "string") c.add("name", "type", "Имя должно быть строкой");
    data.name = String(body.name ?? "").trim();
    if (!c.has("name")) {
        if (!data.name) c.add("name", "range", "Имя обязательно");
        else if (data.name.length < 2 || data.name.length > 60) c.add("name", "range", "Имя: от 2 до 60 символов");
    }

    // --- компания ---
    data.company = String(body.company ?? "").trim();
    if (data.company.length > 100) c.add("company", "range", "Компания: не больше 100 символов");

    // --- телефон: синтаксическая проверка формата ---
    data.phone = String(body.phone ?? "").trim();
    if (data.phone && !PHONE.test(data.phone)) c.add("phone", "syntax", "Телефон в формате +7 701 111 22 33");

    // --- email: синтаксическая проверка формата ---
    data.email = String(body.email ?? "").trim().toLowerCase();
    if (data.email && !EMAIL.test(data.email)) c.add("email", "syntax", "Неверный формат email, пример: name@mail.kz");

    // --- статус: только из списка ---
    data.status = body.status === undefined || body.status === "" ? "new" : body.status;
    if (typeof data.status !== "string") c.add("status", "type", "Статус должен быть строкой");
    else if (!statuses[data.status]) c.add("status", "range", "Статус может быть только: " + Object.keys(statuses).join(", "));

    // --- бюджет: сначала тип (целое число), потом диапазон ---
    const rawBudget = body.budget === undefined || body.budget === "" ? 0 : body.budget;
    data.budget = Number(rawBudget);
    if (typeof rawBudget === "boolean" || !Number.isInteger(data.budget)) c.add("budget", "type", "Бюджет должен быть целым числом");
    else if (data.budget < 0 || data.budget > 100000000) c.add("budget", "range", "Бюджет: от 0 до 100 000 000 ₸");

    // --- услуги (теги): массив строк ---
    const tags = body.tags === undefined ? [] : body.tags;
    if (!Array.isArray(tags) || tags.some(t => typeof t !== "string")) c.add("tags", "type", "Услуги должны быть списком строк");
    else {
        data.tags = tags.map(t => t.trim()).filter(Boolean);
        if (data.tags.length > 10) c.add("tags", "range", "Не больше 10 услуг");
        else if (data.tags.some(t => t.length > 30)) c.add("tags", "range", "Название услуги: не больше 30 символов");
    }

    c.throwIfErrors();       // 422, если хоть одна проверка не прошла
    return data;
}

module.exports = { validateClient };
