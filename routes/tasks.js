// ===== Глава 7 (MySQL и Express) и Лаба 8: задачи по клиентам =====
const express = require("express");
const { pool } = require("../db/mysql");
const { Client } = require("../models/Client");
const { AppError } = require("../errors/AppError");
const { validateTask } = require("../validators/task");
const asyncHandler = require("../middleware/asyncHandler");
const { formError } = require("./formErrors");

const router = express.Router();

async function clientNames() {
    const clients = await Client.find({}, "name").sort({ name: 1 });
    return clients.map(c => c.name);
}

const today = () => new Date().toISOString().slice(0, 10);

// 400 / 404: найти задачу по номеру
async function findTaskOrFail(id) {
    if (!/^\d+$/.test(String(id))) throw new AppError("INVALID_ID", { id });
    const [rows] = await pool.query("SELECT * FROM tasks WHERE id = ?", [id]);
    if (rows.length === 0) throw new AppError("TASK_NOT_FOUND", { id });
    return rows[0];
}

// бизнес-правила задачи
async function checkTaskRules(task, existing = null) {
    // 422: клиент должен существовать в MongoDB
    if (task.client && !(await Client.exists({ name: task.client }))) {
        throw new AppError("UNKNOWN_CLIENT", { field: "client", client: task.client });
    }
    // 422: у открытой задачи срок не может быть в прошлом (проверяем, если срок новый или изменён)
    const dueChanged = !existing || existing.due !== task.due;
    if (!task.done && task.due && dueChanged && task.due < today()) {
        throw new AppError("DUE_DATE_IN_PAST", { field: "due", due: task.due, today: today() });
    }
}

// список задач (+ фильтр: /tasks?done=0 или /tasks?done=1)
router.get("/", asyncHandler(async function (request, response) {
    const done = request.query.done;
    let rows;
    if (done === "0" || done === "1") {
        [rows] = await pool.query("SELECT * FROM tasks WHERE done = ? ORDER BY due", [Number(done)]);
    } else {
        [rows] = await pool.query("SELECT * FROM tasks ORDER BY done, due");
    }
    const [[stats]] = await pool.query("SELECT COUNT(*) AS total, SUM(done = 0) AS open FROM tasks");
    response.render("tasks", {
        title: "Задачи", page: "tasks", tasks: rows, total: stats.total, open: Number(stats.open || 0),
        filter: { all: done !== "0" && done !== "1", open: done === "0", done: done === "1" }
    });
}));

// форма добавления
router.get("/create", asyncHandler(async function (_, response) {
    response.render("task-form", { title: "Новая задача", page: "tasks", action: "/tasks/create", task: {}, clients: await clientNames(), today: today() });
}));

// добавление: INSERT
router.post("/create", async function (request, response, next) {
    const model = { title: "Новая задача", page: "tasks", action: "/tasks/create", task: request.body, today: today() };
    try {
        const task = validateTask(request.body);          // 422 VALIDATION_ERROR
        await checkTaskRules(task);                       // 422 бизнес-ошибки
        const [result] = await pool.query(
            "INSERT INTO tasks (title, client, due, done) VALUES (?, ?, ?, ?)",
            [task.title, task.client, task.due, task.done]
        );
        console.log("MySQL: добавлена задача, id =", result.insertId);
        response.redirect("/tasks");
    } catch (err) {
        try { model.clients = await clientNames(); } catch (_) { model.clients = []; }
        formError(err, response, next, "task-form", model);
    }
});

// форма редактирования
router.get("/edit/:id", asyncHandler(async function (request, response) {
    const task = await findTaskOrFail(request.params.id);     // 400 / 404
    response.render("task-form", { title: "Изменить задачу", page: "tasks", action: "/tasks/edit", task, clients: await clientNames(), today: today() });
}));

// изменение: UPDATE
router.post("/edit", async function (request, response, next) {
    const model = { title: "Изменить задачу", page: "tasks", action: "/tasks/edit", task: request.body, today: today() };
    try {
        const existing = await findTaskOrFail(request.body.id);
        const task = validateTask(request.body);
        await checkTaskRules(task, existing);
        await pool.query(
            "UPDATE tasks SET title = ?, client = ?, due = ?, done = ? WHERE id = ?",
            [task.title, task.client, task.due, task.done, task.id]
        );
        response.redirect("/tasks");
    } catch (err) {
        try { model.clients = await clientNames(); } catch (_) { model.clients = []; }
        formError(err, response, next, "task-form", model);
    }
});

// отметить выполненной / вернуть в работу
router.post("/toggle/:id", asyncHandler(async function (request, response) {
    const task = await findTaskOrFail(request.params.id);
    await pool.execute("UPDATE tasks SET done = 1 - done WHERE id = ?", [task.id]);
    response.redirect(request.get("Referer") || "/tasks");
}));

// удаление: DELETE
router.post("/delete/:id", asyncHandler(async function (request, response) {
    const task = await findTaskOrFail(request.params.id);
    const [result] = await pool.query("DELETE FROM tasks WHERE id = ?", [task.id]);
    console.log("MySQL: удалено строк:", result.affectedRows);
    response.redirect("/tasks");
}));

module.exports = router;
