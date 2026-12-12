// ===== Глава 6. Node.js и MongoDB =====
// Здесь два способа работы с MongoDB:
// 1) Mongoose — для клиентов (схема, модель, валидация);
// 2) «голый» драйвер mongodb (MongoClient) — для журнала действий.
const mongoose = require("mongoose");
const MongoClient = require("mongodb").MongoClient;
const config = require("../config");

// создаём объект MongoClient и передаём ему строку подключения
const mongoClient = new MongoClient(config.mongoUrl);

async function connectMongo() {
    // --- драйвер mongodb ---
    await mongoClient.connect();                                // подключение к серверу
    const result = await mongoClient.db("admin").command({ ping: 1 });  // пинг сервера
    console.log("MongoDB: подключение с сервером успешно установлено", result);

    const db = mongoClient.db(config.mongoDbName);             // объект базы данных
    const log = db.collection("log");                           // объект коллекции
    const count = await log.countDocuments();                   // количество документов
    console.log(`MongoDB: в коллекции log ${count} документов`);

    // --- Mongoose ---
    await mongoose.connect(config.mongoUrl + config.mongoDbName);
    console.log("MongoDB: Mongoose подключён");
    mongoose.connection.on("error", err => console.log("MongoDB: ошибка подключения:", err.message));

    // Лаба 8: уникальный индекс email (уровень базы данных)
    try {
        await require("../models/User").User.createIndexes();
        await require("../models/Client").Client.createIndexes();
        console.log("MongoDB: уникальный индекс email готов");
    } catch (err) {
        console.log("MongoDB: индекс email не создан:", err.message);
    }

    return log;
}

async function closeMongo() {
    await mongoClient.close();       // закрываем подключение драйвера
    await mongoose.disconnect();     // отключаем Mongoose
}

module.exports = { connectMongo, closeMongo, mongoClient };
