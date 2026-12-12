// ===== Глава 6. Express и MongoDB (драйвер mongodb без Mongoose) =====
// Журнал действий: каждое изменение клиента записывается сюда (insertOne в db/seedMongo.js).
// Коллекция берётся из app.locals.log — её положили туда в app.js при запуске.
const express = require("express");
const { ObjectId } = require("mongodb");

const router = express.Router();

const actions = { create: "Добавление", update: "Изменение", delete: "Удаление", system: "Система" };

function toObjectId(id) {
    return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

// страница журнала: find() с фильтром, findOne(), countDocuments()
router.get("/", async function (request, response, next) {
    try {
        const log = request.app.locals.log;
        const action = request.query.action;
        const filter = actions[action] ? { action } : {};      // фильтрация: { action: "create" }

        const entries = await log.find(filter).sort({ pinned: -1, date: -1 }).toArray();
        const unread = await log.countDocuments({ read: false });
        const last = await log.findOne({}, { sort: { date: -1 } });   // одна самая свежая запись

        response.render("log", {
            title: "Журнал",
            page: "log",
            entries: entries.map(e => ({ ...e, id: e._id.toString(), actionName: actions[e.action] || e.action })),
            total: await log.countDocuments(),
            unread,
            last,
            filters: Object.entries(actions).map(([key, label]) => ({ key, label, active: key === action })),
            allActive: !actions[action],
            message: request.query.msg
        });
    } catch (err) { next(err); }
});

// ----- обновление -----

// findOneAndUpdate: отметить запись прочитанной и сразу получить её новое состояние
router.post("/read/:id", async function (request, response, next) {
    try {
        const _id = toObjectId(request.params.id);
        if (!_id) return response.redirect("/log");
        const entry = await request.app.locals.log.findOneAndUpdate(
            { _id },
            { $set: { read: true } },
            { returnDocument: "after" }          // вернуть документ ПОСЛЕ изменения
        );
        const msg = entry ? `Прочитано: «${entry.text}»` : "Запись не найдена";
        response.redirect("/log?msg=" + encodeURIComponent(msg));
    } catch (err) { next(err); }
});

// updateOne: закрепить / открепить одну запись
router.post("/pin/:id", async function (request, response, next) {
    try {
        const _id = toObjectId(request.params.id);
        if (!_id) return response.redirect("/log");
        const pinned = request.body.pinned === "1";
        const result = await request.app.locals.log.updateOne({ _id }, { $set: { pinned } });
        response.redirect("/log?msg=" + encodeURIComponent(`updateOne: изменено документов: ${result.modifiedCount}`));
    } catch (err) { next(err); }
});

// updateMany: отметить все непрочитанные записи как прочитанные
router.post("/read-all", async function (request, response, next) {
    try {
        const result = await request.app.locals.log.updateMany({ read: false }, { $set: { read: true } });
        response.redirect("/log?msg=" + encodeURIComponent(`updateMany: прочитано записей: ${result.modifiedCount}`));
    } catch (err) { next(err); }
});

// ----- удаление -----

// deleteOne: удалить одну запись
router.post("/delete/:id", async function (request, response, next) {
    try {
        const _id = toObjectId(request.params.id);
        if (!_id) return response.redirect("/log");
        const result = await request.app.locals.log.deleteOne({ _id });
        response.redirect("/log?msg=" + encodeURIComponent(`deleteOne: удалено документов: ${result.deletedCount}`));
    } catch (err) { next(err); }
});

// deleteMany: удалить все прочитанные
router.post("/delete-read", async function (request, response, next) {
    try {
        const result = await request.app.locals.log.deleteMany({ read: true });
        response.redirect("/log?msg=" + encodeURIComponent(`deleteMany: удалено прочитанных: ${result.deletedCount}`));
    } catch (err) { next(err); }
});

// findOneAndDelete: удалить самую старую запись и получить её
router.post("/delete-oldest", async function (request, response, next) {
    try {
        const entry = await request.app.locals.log.findOneAndDelete({}, { sort: { date: 1 } });
        const msg = entry ? `findOneAndDelete: удалена самая старая запись «${entry.text}»` : "Журнал пуст";
        response.redirect("/log?msg=" + encodeURIComponent(msg));
    } catch (err) { next(err); }
});

// drop: удалить всю коллекцию (она создастся заново при следующей записи)
router.post("/drop", async function (request, response, next) {
    try {
        const log = request.app.locals.log;
        if (await log.countDocuments() > 0) await log.drop();
        response.redirect("/log?msg=" + encodeURIComponent("drop: коллекция журнала удалена"));
    } catch (err) { next(err); }
});

// ----- JSON API журнала (как в теме «Express и MongoDB») -----

// все записи: find().toArray()
router.get("/api", async function (request, response, next) {
    try {
        response.send(await request.app.locals.log.find({}).sort({ date: -1 }).toArray());
    } catch (err) { next(err); }
});

// одна запись по id: findOne({ _id: new ObjectId(id) })
router.get("/api/:id", async function (request, response, next) {
    try {
        const _id = toObjectId(request.params.id);
        const entry = _id ? await request.app.locals.log.findOne({ _id }) : null;
        if (entry) response.send(entry);
        else response.sendStatus(404);
    } catch (err) { next(err); }
});

module.exports = router;
