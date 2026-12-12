// Начальные данные MongoDB (добавляются, только если коллекции пустые)
const { Client } = require("../models/Client");

async function seedMongo(log) {
    // Mongoose: Client.create() с массивом добавит сразу несколько документов
    if (await Client.countDocuments() === 0) {
        await Client.create([
            { name: "Айгерим Сапарова", company: "Кофейня «Бариста»", phone: "+7 701 111 22 33", email: "aigerim@barista.kz", status: "won",  budget: 350000, tags: ["WhatsApp-бот", "CRM"], createdAt: "2026-09-02" },
            { name: "Данияр Ахметов",   company: "АвтоШина",          phone: "+7 702 222 33 44", email: "",                   status: "work", budget: 600000, tags: ["AI-агент", "Каталог"], createdAt: "2026-09-18" },
            { name: "Мария Ким",        company: "Студия йоги «Ом»",  phone: "+7 705 333 44 55", email: "maria@om-yoga.kz",   status: "new",  budget: 150000, tags: ["Лендинг"], createdAt: "2026-10-10" },
            { name: "Ерлан Жумабаев",   company: "СтройМаркет",       phone: "+7 707 444 55 66", email: "erlan@stroy.kz",     status: "lost", budget: 900000, tags: ["CRM", "Рассылки"], createdAt: "2026-08-25" }
        ]);
        console.log("MongoDB: добавлены начальные клиенты");
    }

    // драйвер mongodb: insertMany() добавляет массив документов
    if (await log.countDocuments() === 0) {
        const result = await log.insertMany([
            { action: "system", text: "Сервис запущен впервые, база создана", read: false, date: new Date() },
            { action: "create", text: "Добавлены начальные клиенты", read: false, date: new Date() }
        ]);
        console.log(`MongoDB: в журнал добавлено записей: ${result.insertedCount}`);
    }
}

// добавить запись в журнал: insertOne()
async function addLog(log, action, text) {
    await log.insertOne({ action, text, read: false, date: new Date() });
}

module.exports = { seedMongo, addLog };
