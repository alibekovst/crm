// ===== Валидация сделки (MySQL / Sequelize) =====
const { Checker } = require("./Checker");

function validateDeal(body) {
    const c = new Checker();
    const deal = {};

    // --- название ---
    deal.title = String(body.title ?? "").trim();
    if (!deal.title) c.add("title", "range", "Укажите название сделки");
    else if (deal.title.length < 3 || deal.title.length > 100) c.add("title", "range", "Название: от 3 до 100 символов");

    // --- клиент ---
    deal.client = String(body.client ?? "").trim();
    if (!deal.client) c.add("client", "range", "Выберите клиента");

    // --- сумма: тип и диапазон ---
    const rawAmount = body.amount === undefined || body.amount === "" ? 0 : body.amount;
    deal.amount = Number(rawAmount);
    if (!Number.isInteger(deal.amount)) c.add("amount", "type", "Сумма должна быть целым числом");
    else if (deal.amount < 0 || deal.amount > 100000000) c.add("amount", "range", "Сумма: от 0 до 100 000 000 ₸");

    // --- менеджер: номер (целое число) ---
    deal.managerId = body.managerId ? Number(body.managerId) : null;
    if (body.managerId && !Number.isInteger(deal.managerId)) c.add("managerId", "type", "Неверный номер менеджера");

    // --- услуги: список номеров ---
    const serviceIds = [].concat(body.services || []).map(Number);
    if (serviceIds.some(id => !Number.isInteger(id))) c.add("services", "type", "Неверный номер услуги");
    else if (serviceIds.length > 5) c.add("services", "range", "Не больше 5 услуг в одной сделке");

    if (body.id !== undefined && body.id !== "") {
        deal.id = Number(body.id);
        if (!Number.isInteger(deal.id) || deal.id < 1) c.add("id", "type", "Неверный номер сделки");
    }

    c.throwIfErrors();
    return { deal, serviceIds };
}

module.exports = { validateDeal };
