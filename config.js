// Настройки подключения к базам данных.
// ВАЖНО: в mysql.password впиши свой пароль от root, который задавал при установке MySQL.
module.exports = {
    // MongoDB: клиенты (Mongoose) и журнал действий (драйвер mongodb)
    mongoUrl: "mongodb://127.0.0.1:27017/",
    mongoDbName: "minicrm",

    // MySQL: задачи (драйвер mysql2) и сделки/команда (Sequelize)
    mysql: {
        host: "localhost",
        user: "root",
        password: "123456",
        database: "minicrm"
    },

    port: 3000,

    // ----- Лаба 8 -----
    // не больше 30 запросов к API за 10 секунд с одного адреса (иначе 429)
    rateLimit: { windowMs: 10000, max: 30 },
    // бизнес-правило: сколько сделок может вести один менеджер
    maxDealsPerManager: 5,

    // ----- Лаба 9. Аутентификация и авторизация -----
    jwt: {
        // секретный ключ подписи токена. Кто знает ключ, тот может выпускать токены,
        // поэтому в реальном проекте его хранят в переменной окружения JWT_SECRET
        secret: process.env.JWT_SECRET || "mini-crm-dev-secret-change-me",
        expiresIn: "2h"            // токен действует 2 часа, потом нужно войти заново
    },
    bcryptRounds: 10,              // «стоимость» хэширования: чем больше, тем дольше подбирать пароль

    // Надёжный способ получить роль admin: этот пользователь создаётся сервером при первом запуске.
    // Через /api/register роль admin получить нельзя.
    admin: { name: "Алибек", email: "admin@minicrm.kz", password: "admin123" },
    // демо-пользователь с ролью customer (для проверки 403)
    demoCustomer: { name: "Асель", email: "customer@minicrm.kz", password: "customer123" }
};
