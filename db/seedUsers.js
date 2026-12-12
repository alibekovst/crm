// ===== Лаба 9. Первый администратор =====
// Роль admin выдаётся только надёжным способом: этот код выполняется на сервере
// при запуске, данные берутся из config.js. Через регистрацию admin не получить.
const bcrypt = require("bcryptjs");
const config = require("../config");
const { User } = require("../models/User");

async function createUser({ name, email, password }, role) {
    const exists = await User.findOne({ email });
    if (exists) return false;
    const hash = await bcrypt.hash(password, config.bcryptRounds);
    await User.create({ name, email, password: hash, role });
    return true;
}

async function seedUsers() {
    if (await createUser(config.admin, "admin")) {
        console.log(`Пользователи: создан администратор ${config.admin.email}`);
    }
    if (await createUser(config.demoCustomer, "customer")) {
        console.log(`Пользователи: создан демо-пользователь ${config.demoCustomer.email}`);
    }
    console.log(`Пользователи: в базе ${await User.countDocuments()} (admin: ${await User.countDocuments({ role: "admin" })})`);
}

module.exports = { seedUsers };
