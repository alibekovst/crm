// ===== Валидация задачи (MySQL / mysql2) =====
const { Checker } = require("./Checker");

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validateTask(body) {
    const c = new Checker();
    const task = {};

    // --- текст задачи ---
    task.title = String(body.title ?? "").trim();
    if (!task.title) c.add("title", "range", "Укажите, что нужно сделать");
    else if (task.title.length < 3 || task.title.length > 255) c.add("title", "range", "Текст задачи: от 3 до 255 символов");

    // --- клиент ---
    task.client = String(body.client ?? "").trim();
    if (task.client.length > 255) c.add("client", "range", "Слишком длинное имя клиента");

    // --- срок: синтаксис ГГГГ-ММ-ДД и реальная дата ---
    task.due = body.due ? String(body.due) : null;
    if (task.due) {
        const [y, m, d] = task.due.split("-").map(Number);
        const date = new Date(Date.UTC(y, m - 1, d));
        const real = DATE.test(task.due) && date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
        if (!real) c.add("due", "syntax", "Дата в формате ГГГГ-ММ-ДД (например, 31.02 не существует)");
    }

    // --- выполнена: только 0 или 1 ---
    const done = body.done ?? "0";
    if (!["0", "1", 0, 1].includes(done)) c.add("done", "type", "Поле «выполнена» может быть только 0 или 1");
    task.done = Number(done) === 1 ? 1 : 0;

    // --- id при редактировании: целое число ---
    if (body.id !== undefined && body.id !== "") {
        task.id = Number(body.id);
        if (!Number.isInteger(task.id) || task.id < 1) c.add("id", "type", "Неверный номер задачи");
    }

    c.throwIfErrors();
    return task;
}

module.exports = { validateTask };
