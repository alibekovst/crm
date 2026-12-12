// ===== Глава 7. MySQL (драйвер mysql2) =====
const mysql = require("mysql2");
const config = require("../config");

// 1) Обычное подключение createConnection: создаём базу данных и таблицу (один раз при запуске)
function prepareDatabase() {
    return new Promise((resolve, reject) => {
        // подключаемся к серверу без указания базы (её ещё может не быть)
        const connection = mysql.createConnection({
            host: config.mysql.host,
            user: config.mysql.user,
            password: config.mysql.password
        });

        connection.connect(function (err) {
            if (err) return reject(new Error("MySQL: ошибка подключения: " + err.message));
            console.log("MySQL: подключение к серверу успешно установлено");
        });

        // создание базы данных
        connection.query(`CREATE DATABASE IF NOT EXISTS \`${config.mysql.database}\` CHARACTER SET utf8mb4`, function (err) {
            if (err) return reject(err);
        });
        connection.query(`USE \`${config.mysql.database}\``);

        // создание таблицы задач
        const sql = `CREATE TABLE IF NOT EXISTS tasks (
            id INT PRIMARY KEY AUTO_INCREMENT,
            title VARCHAR(255) NOT NULL,
            client VARCHAR(255) NOT NULL DEFAULT '',
            due DATE NULL,
            done TINYINT(1) NOT NULL DEFAULT 0
        )`;
        connection.query(sql, function (err) {
            if (err) return reject(err);
            console.log("MySQL: таблица tasks готова");

            // закрытие подключения: end() дождётся выполнения всех отправленных запросов
            connection.end(function (err) {
                if (err) return reject(err);
                console.log("MySQL: подключение закрыто");
                resolve();
            });
        });
    });
}

// 2) Пул подключений с Promise API — им пользуется всё приложение
const pool = mysql.createPool({
    connectionLimit: 5,
    host: config.mysql.host,
    user: config.mysql.user,
    password: config.mysql.password,
    database: config.mysql.database,
    dateStrings: true          // даты приходят строкой "2026-11-07", а не объектом Date
}).promise();

// Лаба 8, уровень базы данных: ограничение CHECK — MySQL сам не примет задачу,
// у которой текст короче 3 символов. Добавляем его и в уже созданную таблицу (лаба 7).
async function ensureTaskChecks() {
    const [rows] = await pool.query(
        "SELECT COUNT(*) AS count FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'tasks' AND CONSTRAINT_NAME = 'chk_tasks_title'",
        [config.mysql.database]
    );
    if (rows[0].count === 0) {
        await pool.query("ALTER TABLE tasks ADD CONSTRAINT chk_tasks_title CHECK (CHAR_LENGTH(TRIM(title)) >= 3)");
        console.log("MySQL: добавлено ограничение CHECK для tasks.title");
    }
}

// начальные задачи, если таблица пустая
async function seedTasks() {
    const [rows] = await pool.query("SELECT COUNT(*) AS count FROM tasks");
    if (rows[0].count > 0) return;

    const tasks = [
        ["Позвонить и уточнить ТЗ", "Мария Ким", "2026-11-10", 0],
        ["Отправить коммерческое предложение", "Данияр Ахметов", "2026-11-12", 0],
        ["Подключить WhatsApp-бота", "Айгерим Сапарова", "2026-11-05", 1]
    ];
    // добавление множества значений: один знак ? после VALUES
    const [result] = await pool.query("INSERT INTO tasks (title, client, due, done) VALUES ?", [tasks]);
    console.log(`MySQL: добавлено начальных задач: ${result.affectedRows}`);
}

module.exports = { prepareDatabase, pool, seedTasks, ensureTaskChecks };
