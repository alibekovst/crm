// ===== Глава 6 (Express + Mongoose), Лаба 8 (ошибки) и Лаба 9 (роли): REST API клиентов =====
// Клиенты — это «ресурс» из задания лабы 9:
//   GET    /api/clients       — все пользователи (даже без входа)
//   POST   /api/clients       — только admin
//   PUT    /api/clients/:id   — только admin
//   DELETE /api/clients/:id   — только admin
// Порядок обработки запроса:
//   1) запрос (400, если тело не JSON) -> 2) authenticate (401) -> authorize (403)
//   -> 3) формат, типы, ограничения (validateClient, 422) -> 4) бизнес-правила (404 / 409 / 422)
//   -> 5) операция и ответ. Любая ошибка уходит в errorHandler и логируется с request ID
const express = require("express");
const mongoose = require("mongoose");
const { Client, statuses } = require("../models/Client");
const { pool } = require("../db/mysql");
const { addLog } = require("../db/seedMongo");
const { AppError } = require("../errors/AppError");
const { validateClient } = require("../validators/client");
const authenticate = require("../middleware/authenticate");     // лаба 9: кто ты? (401)
const authorize = require("../middleware/authorize");           // лаба 9: что тебе можно? (403)
const asyncHandler = require("../middleware/asyncHandler");

const router = express.Router();

// успешный ответ — тоже в едином формате
const ok = (response, data, status = 200) => response.status(status).send({ success: true, data });

// 400: для POST и PUT тело обязано быть JSON-объектом
router.use(function (request, response, next) {
    if (["POST", "PUT"].includes(request.method)) {
        if (!request.is("application/json")) return next(new AppError("UNSUPPORTED_BODY"));
        if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) return next(new AppError("INVALID_JSON"));
    }
    next();
});

// 400 / 404: найти клиента по id или выбросить ошибку
async function findClientOrFail(id) {
    if (!mongoose.isValidObjectId(id)) throw new AppError("INVALID_ID", { id });
    const client = await Client.findById(id);
    if (!client) throw new AppError("CLIENT_NOT_FOUND", { id });
    return client;
}

// ---------- бизнес-правила клиента ----------
async function checkClientRules(data, existing = null) {
    // 422: в статусе «Сделка» должен быть бюджет
    if (data.status === "won" && data.budget <= 0) {
        throw new AppError("BUDGET_REQUIRED_FOR_DEAL", { field: "budget", status: data.status });
    }
    // 409: закрытую сделку нельзя вернуть в другой статус
    if (existing && existing.status === "won" && data.status !== "won") {
        throw new AppError("CLIENT_STATUS_CONFLICT", { from: statuses[existing.status], to: statuses[data.status] });
    }
    // 409: email должен быть уникальным
    if (data.email) {
        const sameEmail = await Client.findOne({ email: data.email, _id: { $ne: existing ? existing._id : null } });
        if (sameEmail) throw new AppError("CLIENT_EMAIL_EXISTS", { field: "email", owner: sameEmail.name });
    }
}

// ---------- маршруты ----------

// все клиенты (читать может любой)
router.get("/clients", asyncHandler(async function (_, response) {
    ok(response, await Client.find({}).sort({ createdAt: -1 }));
}));

// один клиент
router.get("/clients/:id", asyncHandler(async function (request, response) {
    ok(response, await findClientOrFail(request.params.id));
}));

// добавление: только admin (customer получит 403, без токена — 401)
router.post("/clients", authenticate, authorize("admin"), asyncHandler(async function (request, response) {
    const data = validateClient(request.body);          // 422 VALIDATION_ERROR
    await checkClientRules(data);                        // 422 / 409 бизнес-ошибки
    const client = await Client.create(data);            // схема Mongoose — последняя проверка
    await addLog(request.app.locals.log, "create", `Добавлен клиент: ${client.name} (${request.user.name})`);
    ok(response, client, 201);
}));

// изменение: только admin, id в адресе
router.put("/clients/:id", authenticate, authorize("admin"), asyncHandler(async function (request, response) {
    const existing = await findClientOrFail(request.params.id);
    const data = validateClient(request.body);
    await checkClientRules(data, existing);
    const client = await Client.findByIdAndUpdate(existing._id, data, { returnDocument: "after", runValidators: true });
    await addLog(request.app.locals.log, "update", `Изменён клиент: ${client.name} (статус: ${statuses[client.status]}, ${request.user.name})`);
    ok(response, client);
}));

// удаление: только admin
router.delete("/clients/:id", authenticate, authorize("admin"), asyncHandler(async function (request, response) {
    const client = await findClientOrFail(request.params.id);

    // 409: нельзя удалить клиента с открытыми задачами (проверка в MySQL)
    const [[tasks]] = await pool.query("SELECT COUNT(*) AS open FROM tasks WHERE client = ? AND done = 0", [client.name]);
    if (tasks.open > 0) throw new AppError("CLIENT_HAS_OPEN_TASKS", { openTasks: tasks.open });

    await Client.findByIdAndDelete(client._id);
    await addLog(request.app.locals.log, "delete", `Удалён клиент: ${client.name} (${request.user.name})`);
    ok(response, client);
}));

module.exports = router;
