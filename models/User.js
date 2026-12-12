// ===== Лаба 9. Модель пользователя (MongoDB / Mongoose) =====
const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const roles = {
    customer: "Пользователь",      // роль по умолчанию: смотрит данные, свой профиль
    admin: "Администратор"          // добавляет, меняет, удаляет данные, управляет пользователями
};

const userScheme = new Schema({
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: {
        type: String,
        required: true,
        unique: true,              // уникальный индекс: два одинаковых email база не примет
        lowercase: true,
        trim: true,
        match: /^\S+@\S+\.\S+$/
    },
    // в базе хранится НЕ пароль, а его bcrypt-хэш: $2b$10$...
    // select: false — по умолчанию хэш не достаётся из базы, только по явному запросу
    password: { type: String, required: true, select: false },
    role: { type: String, enum: Object.keys(roles), default: "customer" },
    createdAt: { type: Date, default: Date.now }
}, {
    versionKey: false,
    toJSON: {
        virtuals: true,
        // даже если хэш случайно достали, в JSON-ответ он не попадёт
        transform(doc, ret) {
            delete ret._id;
            delete ret.password;
            return ret;
        }
    }
});

const User = mongoose.model("User", userScheme);   // коллекция users

module.exports = { User, roles };
