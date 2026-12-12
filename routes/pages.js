// Страницы сервиса. Данные теперь берутся из баз, а не из массива в памяти.
const express = require("express");
const mongoose = require("mongoose");
const { Client, statuses } = require("../models/Client");
const { pool } = require("../db/mysql");
const { Manager, Profile, Deal, Service } = require("../db/sequelize");
const { AppError, catalog } = require("../errors/AppError");
const { recentErrors } = require("../middleware/errorHandler");
const config = require("../config");

const router = express.Router();

// документы Mongoose -> обычные объекты (Handlebars работает только с обычными объектами)
const plain = docs => docs.map(d => d.toObject());

// ===== Handlebars =====

// Главная: сводка сразу из трёх источников
router.get("/", async function (request, response, next) {
    try {
        const [[tasks]] = await pool.query("SELECT SUM(done = 0) AS open FROM tasks");   // MySQL
        response.render("home", {
            title: "Главная",
            page: "home",
            total: await Client.countDocuments(),                        // Mongoose
            inWork: await Client.countDocuments({ status: "work" }),
            won: await Client.countDocuments({ status: "won" }),
            openTasks: Number(tasks.open || 0),
            dealsSum: (await Deal.sum("amount")) || 0,                   // Sequelize
            lastLog: await request.app.locals.log.findOne({}, { sort: { date: -1 } }),  // драйвер mongodb
            latest: plain(await Client.find({}).sort({ createdAt: -1 }).limit(3))
        });
    } catch (err) { next(err); }
});

// Список клиентов (+ фильтр по статусу: /clients?status=work) — Mongoose find() с фильтром
router.get("/clients", async function (request, response, next) {
    try {
        const status = statuses[request.query.status] ? request.query.status : null;
        const list = await Client.find(status ? { status } : {}).sort({ createdAt: -1 });
        const filters = Object.entries(statuses).map(([key, label]) => ({ key, label, active: key === status }));
        response.render("clients", { title: "Клиенты", page: "clients", clients: plain(list), filters, allActive: !status });
    } catch (err) { next(err); }
});

// Карточка клиента — Mongoose findById() + задачи клиента из MySQL + сделки из Sequelize
router.get("/clients/:id", async function (request, response, next) {
    try {
        const id = request.params.id;
        if (!mongoose.isValidObjectId(id)) throw new AppError("INVALID_ID", { id });     // 400
        const client = await Client.findById(id);
        if (!client) throw new AppError("CLIENT_NOT_FOUND", { id });                       // 404

        const [tasks] = await pool.query("SELECT * FROM tasks WHERE client = ? ORDER BY done, due", [client.name]);
        const deals = await Deal.findAll({ where: { client: client.name }, raw: true });
        response.render("client", { title: client.name, page: "clients", client: client.toObject(), tasks, deals });
    } catch (err) { next(err); }
});

// Управление клиентами через REST API (fetch на клиенте)
router.get("/manage", function (_, response) {
    response.render("manage", { title: "Управление", page: "manage", statuses });
});

// Контакты компании
router.get("/contacts", function (_, response) {
    response.render("contacts", {
        title: "Контакты",
        page: "contacts",
        emailsVisible: true,
        emails: ["hello@minicrm.kz", "support@minicrm.kz"],
        phone: "+7 707 000 00 00"
    });
});

// Карта лабораторной работы №7
router.get("/lab7", function (_, response) {
    response.render("lab7", { title: "Лабораторная №7", page: "lab7" });
});

// Лаба №8: проверка ошибок и журнал ошибок
router.get("/lab8", function (request, response) {
    const codes = Object.entries(catalog).map(([code, [status, message]]) => ({ code, status, message }));
    response.render("lab8", {
        title: "Лабораторная №8", page: "lab8",
        codes,
        errors: recentErrors.slice(0, 15),
        maintenance: request.app.locals.maintenance,
        rateLimit: config.rateLimit,
        ...demoAccounts()
    });
});

// ===== Лаба 9: вход, регистрация, профиль, пользователи =====
// Сами страницы открываются всем, а данные они берут из API с токеном —
// поэтому защиту выполняет сервер (authenticate / authorize), а не страница.
const demoAccounts = () => ({ admin: config.admin, customer: config.demoCustomer });

router.get("/login", (_, response) => response.render("login", { title: "Вход", page: "login", ...demoAccounts() }));
router.get("/register", (_, response) => response.render("register", { title: "Регистрация", page: "register" }));
router.get("/profile", (_, response) => response.render("profile", { title: "Профиль", page: "profile" }));
router.get("/users", (_, response) => response.render("users", { title: "Пользователи", page: "users" }));
router.get("/lab9", (_, response) => response.render("lab9", { title: "Лабораторная №9", page: "lab9", ...demoAccounts() }));

// ===== EJS =====

// Отчёт по воронке продаж — данные из MongoDB
router.get("/reports", async function (_, response, next) {
    try {
        const clients = await Client.find({});
        const rows = Object.entries(statuses).map(([key, label]) => {
            const items = clients.filter(c => c.status === key);
            return { key, label, count: items.length, sum: items.reduce((s, c) => s + Number(c.budget), 0) };
        });
        const total = rows.reduce((s, r) => s + r.sum, 0);
        response.render("reports.ejs", { title: "Отчёт", page: "reports", rows, total, clientsCount: clients.length });
    } catch (err) { next(err); }
});

// ===== Pug =====

// Команда и услуги — данные из Sequelize: связь один-к-одному (профиль) и один-ко-многим (сделки)
router.get("/team", async function (_, response, next) {
    try {
        const managers = await Manager.findAll({
            include: [{ model: Profile }, { model: Deal, attributes: ["id", "amount"] }],
            order: [["id", "ASC"]]
        });
        const team = managers.map(m => ({
            name: m.name,
            role: m.role,
            phone: m.profile ? m.profile.phone : "",
            skills: m.profile ? m.profile.skills.split(",").map(s => s.trim()) : [],
            level: m.profile ? m.profile.level : 0,
            dealsCount: m.deals.length,
            dealsSum: m.deals.reduce((s, d) => s + d.amount, 0).toLocaleString("ru-RU") + " ₸"
        }));
        const services = {};
        for (const s of await Service.findAll({ raw: true })) {
            services[s.name] = "от " + s.price.toLocaleString("ru-RU") + " ₸";
        }
        response.render("team.pug", { title: "Команда", page: "team", team, services, hiring: true });
    } catch (err) { next(err); }
});

module.exports = router;
