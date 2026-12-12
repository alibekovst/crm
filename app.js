// Мини-CRM — Лабораторные №7 (базы данных), №8 (валидация и ошибки), №9 (аутентификация и авторизация)
//   MongoDB  (драйвер mongodb + Mongoose) — клиенты и журнал действий
//   MySQL    (драйвер mysql2)             — задачи
//   Sequelize (поверх MySQL)              — команда, сделки, услуги
const express = require("express");
const expressHbs = require("express-handlebars");
const path = require("path");
const helpers = require("./helpers");
const config = require("./config");

const { connectMongo, closeMongo } = require("./db/mongo");
const { seedMongo } = require("./db/seedMongo");
const { seedUsers } = require("./db/seedUsers");
const { prepareDatabase, pool, seedTasks, ensureTaskChecks } = require("./db/mysql");
const { sequelize, seedSequelize } = require("./db/sequelize");

// Лаба 8: обработка ошибок
const requestId = require("./middleware/requestId");
const rateLimit = require("./middleware/rateLimit");
const availability = require("./middleware/availability");
const { errorHandler, notFound } = require("./middleware/errorHandler");

const app = express();
app.locals.maintenance = false;      // режим технических работ (503)

// ---------- Handlebars: движок, layout, частичные представления, хелперы ----------
app.engine("hbs", expressHbs.engine({
    layoutsDir: path.join(__dirname, "views", "layouts"),
    partialsDir: path.join(__dirname, "views", "partials"),
    defaultLayout: "layout",
    extname: "hbs",
    helpers
}));
app.set("view engine", "hbs");
app.set("views", path.join(__dirname, "views"));

app.use(requestId);                                   // номер каждого запроса (для логов)
app.use(express.static(path.join(__dirname, "public")));
app.use("/api", rateLimit);                           // 429: не больше N запросов к API
app.use(express.json());                              // для fetch-запросов с JSON (кривой JSON -> 400)
app.use(express.urlencoded({ extended: false }));     // для обычных html-форм (задачи, сделки)
app.use(availability);                                // 503: тех. работы или база недоступна

// ---------- маршруты ----------
app.use("/api/admin", require("./routes/admin"));     // тех. работы и демонстрация 500
app.use("/api", require("./routes/auth"));       // лаба 9: register, login, profile, users
app.use("/api", require("./routes/api"));        // REST API клиентов (Mongoose)
app.use("/log", require("./routes/log"));        // журнал (драйвер mongodb)
app.use("/tasks", require("./routes/tasks"));    // задачи (mysql2)
app.use("/deals", require("./routes/deals"));    // сделки (Sequelize)
app.use("/", require("./routes/pages"));         // остальные страницы

// ---------- обработка ошибок (всегда в самом конце) ----------
app.use(notFound);          // 404 для неизвестных адресов
app.use(errorHandler);      // единый обработчик всех ошибок

// ---------- запуск: сначала подключаемся к базам, потом запускаем сервер ----------
async function main() {
    try {
        // MongoDB
        const log = await connectMongo();
        app.locals.log = log;              // коллекция журнала доступна во всех обработчиках
        await seedMongo(log);
        await seedUsers();                 // лаба 9: первый администратор и демо-пользователь

        // MySQL: создаём базу и таблицу, заполняем
        await prepareDatabase();
        await ensureTaskChecks();
        await seedTasks();

        // Sequelize: синхронизация моделей с таблицами
        await sequelize.sync();
        console.log("Sequelize: таблицы синхронизированы");
        await seedSequelize();

        app.listen(config.port, () => console.log(`Мини-CRM запущена: http://localhost:${config.port}`));
    } catch (err) {
        console.log("Не удалось запустить сервис:", err.message);
        console.log("Проверь, что MongoDB и MySQL запущены, а пароль в config.js правильный.");
        process.exit(1);
    }
}

main();

// чтобы сервер не падал из-за ошибки, которую никто не поймал, — пишем её в консоль
process.on("unhandledRejection", err => console.log("Необработанная ошибка:", err));

// при нажатии Ctrl+C аккуратно закрываем все подключения
process.on("SIGINT", async () => {
    await closeMongo();
    await pool.end();
    await sequelize.close();
    console.log("Подключения к базам закрыты. Сервис остановлен.");
    process.exit();
});
