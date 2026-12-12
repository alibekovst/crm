// ===== Глава 6. Mongoose: определение схемы и модели =====
const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const statuses = {
    new:  "Новый",
    work: "В работе",
    won:  "Сделка",
    lost: "Отказ"
};

// схема описывает, какие свойства есть у клиента, их типы и правила проверки (валидацию)
const clientScheme = new Schema({
    name: {
        type: String,
        required: [true, "Укажите имя клиента"],          // required — обязательное поле
        minlength: [2, "Имя слишком короткое (минимум 2 символа)"],
        maxlength: [60, "Имя слишком длинное (максимум 60 символов)"],
        trim: true
    },
    company: { type: String, default: "", trim: true },  // default — значение по умолчанию
    phone: {
        type: String,
        default: "",
        trim: true,
        match: [/^$|^\+7 ?\d{3} ?\d{3} ?\d{2} ?\d{2}$/, "Неверный формат телефона"]
    },
    email: {
        type: String,
        default: "",
        trim: true,
        lowercase: true,
        match: [/^$|^\S+@\S+\.\S+$/, "Неверный формат email"]  // match — регулярное выражение
    },
    status: {
        type: String,
        enum: { values: Object.keys(statuses), message: "Неизвестный статус" },  // enum — только из списка
        default: "new"
    },
    budget: {
        type: Number,
        min: [0, "Бюджет не может быть отрицательным"],   // min / max для чисел
        max: [100000000, "Слишком большой бюджет"],
        default: 0
    },
    tags: {
        type: [String],                                  // массив строк
        default: [],
        validate: { validator: v => v.length <= 10, message: "Не больше 10 услуг" }   // своя проверка
    },
    createdAt: { type: String, default: () => new Date().toISOString().slice(0, 10) }
}, {
    versionKey: false,             // отключаем служебное поле __v
    toObject: { virtuals: true },  // добавляет поле id (строка) при превращении в обычный объект
    toJSON: { virtuals: true }
});

// Лаба 8, уровень базы данных: уникальный индекс — два клиента с одинаковым email
// не попадут в базу, даже если проверка в коде пропустит (пустой email не учитывается)
clientScheme.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $gt: "" } } });

// модель Client -> коллекция "clients" в базе (имя во множественном числе)
const Client = mongoose.model("Client", clientScheme);

module.exports = { Client, statuses };
