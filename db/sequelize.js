// ===== Глава 8. Sequelize =====
// ORM: таблицы MySQL описываются как модели, а запросы пишутся методами вместо SQL.
const { Sequelize, Model } = require("sequelize");
const config = require("../config");

// подключение к базе данных
const sequelize = new Sequelize(config.mysql.database, config.mysql.user, config.mysql.password, {
    dialect: "mysql",
    host: config.mysql.host,
    logging: false,                 // не печатать каждый SQL-запрос в консоль
    define: { timestamps: false }   // без столбцов createdAt / updatedAt
});

// ---------- Определение моделей: способ 1 — define() ----------

// менеджер (сотрудник команды)
const Manager = sequelize.define("manager", {
    id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    name: { type: Sequelize.STRING, allowNull: false },
    role: { type: Sequelize.STRING, allowNull: false }
});

// профиль менеджера (у одного менеджера один профиль)
const Profile = sequelize.define("profile", {
    id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    phone: { type: Sequelize.STRING, allowNull: false },
    skills: { type: Sequelize.STRING, allowNull: false },     // через запятую
    level: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 3 }
});

// сделка
const Deal = sequelize.define("deal", {
    id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    // Лаба 8, уровень базы данных: validate проверяет данные перед INSERT / UPDATE
    title: {
        type: Sequelize.STRING, allowNull: false,
        validate: { notEmpty: { msg: "Название не может быть пустым" }, len: { args: [3, 100], msg: "Название: от 3 до 100 символов" } }
    },
    client: {
        type: Sequelize.STRING, allowNull: false,
        validate: { notEmpty: { msg: "Клиент обязателен" } }
    },
    amount: {
        type: Sequelize.INTEGER, allowNull: false, defaultValue: 0,
        validate: { isInt: { msg: "Сумма должна быть целым числом" }, min: { args: [0], msg: "Сумма не может быть отрицательной" } }
    }
});

// ---------- Определение моделей: способ 2 — класс extends Model ----------

// услуга
class Service extends Model {}
Service.init({
    id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    name: { type: Sequelize.STRING, allowNull: false },
    price: { type: Sequelize.INTEGER, allowNull: false }
}, {
    sequelize,
    modelName: "service"
});

// промежуточная таблица для связи многие-ко-многим (сделка <-> услуга)
const DealService = sequelize.define("dealService", {
    id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    quantity: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 }  // доп. данные связи
});

// ---------- Связи ----------

// один-к-одному: у менеджера один профиль (в profiles появится столбец managerId)
Manager.hasOne(Profile, { onDelete: "cascade" });
Profile.belongsTo(Manager);

// один-ко-многим: у менеджера много сделок (в deals появится столбец managerId)
Manager.hasMany(Deal, { onDelete: "set null" });
Deal.belongsTo(Manager);

// многие-ко-многим: в сделке несколько услуг, а услуга входит во многие сделки
Deal.belongsToMany(Service, { through: DealService });
Service.belongsToMany(Deal, { through: DealService });

// ---------- Начальные данные ----------
async function seedSequelize() {
    if (await Manager.count() > 0) return;

    const services = await Service.bulkCreate([
        { name: "AI-агент", price: 300000 },
        { name: "Внедрение CRM", price: 200000 },
        { name: "WhatsApp-рассылки", price: 100000 },
        { name: "Лендинг", price: 150000 }
    ]);

    const alibek = await Manager.create({ name: "Алибек", role: "AI-автоматизация, интеграции" });
    const asel = await Manager.create({ name: "Асель", role: "Менеджер проектов" });
    const timur = await Manager.create({ name: "Тимур", role: "Frontend-разработчик" });

    // один-к-одному: создаём профиль и привязываем методом setИМЯ_МОДЕЛИ()
    await alibek.setProfile(await Profile.create({ phone: "+7 707 111 00 01", skills: "Node.js, n8n, amoCRM", level: 5 }));
    await asel.setProfile(await Profile.create({ phone: "+7 707 111 00 02", skills: "Коммуникация, Планирование", level: 4 }));
    await timur.setProfile(await Profile.create({ phone: "+7 707 111 00 03", skills: "HTML/CSS, JavaScript", level: 3 }));

    // один-ко-многим: создаём сделку через главную модель методом createИМЯ_МОДЕЛИ()
    const d1 = await alibek.createDeal({ title: "WhatsApp-бот для кофейни", client: "Айгерим Сапарова", amount: 350000 });
    const d2 = await asel.createDeal({ title: "CRM для шинного магазина", client: "Данияр Ахметов", amount: 600000 });
    const d3 = await timur.createDeal({ title: "Сайт для студии йоги", client: "Мария Ким", amount: 150000 });

    // многие-ко-многим: addИМЯ_МОДЕЛИ() с данными промежуточной таблицы (through)
    await d1.addService(services[0], { through: { quantity: 1 } });
    await d1.addService(services[2], { through: { quantity: 2 } });
    await d2.addService(services[1], { through: { quantity: 1 } });
    await d2.addService(services[0], { through: { quantity: 1 } });
    await d3.addService(services[3], { through: { quantity: 1 } });

    console.log("Sequelize: добавлены начальные данные");
}

module.exports = { sequelize, Manager, Profile, Deal, Service, DealService, seedSequelize };
