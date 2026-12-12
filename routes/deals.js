// ===== Глава 8 (Sequelize и Express) и Лаба 8: сделки =====
const express = require("express");
const { Op } = require("sequelize");
const config = require("../config");
const { Manager, Deal, Service } = require("../db/sequelize");
const { Client } = require("../models/Client");
const { AppError } = require("../errors/AppError");
const { validateDeal } = require("../validators/deal");
const asyncHandler = require("../middleware/asyncHandler");
const { formError } = require("./formErrors");

const router = express.Router();

async function formData() {
    const managers = await Manager.findAll({ raw: true });
    const services = await Service.findAll({ raw: true });
    const clients = (await Client.find({}, "name").sort({ name: 1 })).map(c => c.name);
    return { managers, services, clients };
}

// 400 / 404: найти сделку по номеру
async function findDealOrFail(id) {
    if (!/^\d+$/.test(String(id))) throw new AppError("INVALID_ID", { id });
    const deal = await Deal.findByPk(id);
    if (!deal) throw new AppError("DEAL_NOT_FOUND", { id });
    return deal;
}

// бизнес-правила сделки
async function checkDealRules(deal, serviceIds, dealId = null) {
    // 422 / 409: клиент должен существовать и не быть в статусе «Отказ»
    const client = await Client.findOne({ name: deal.client });
    if (!client) throw new AppError("UNKNOWN_CLIENT", { field: "client", client: deal.client });
    if (client.status === "lost") throw new AppError("CLIENT_LOST", { field: "client", client: deal.client });

    // 422 / 409: менеджер существует и не перегружен
    if (deal.managerId) {
        const manager = await Manager.findByPk(deal.managerId);
        if (!manager) throw new AppError("UNKNOWN_MANAGER", { field: "managerId" });
        const count = await Deal.count({ where: { managerId: deal.managerId, ...(dealId ? { id: { [Op.ne]: dealId } } : {}) } });
        if (count >= config.maxDealsPerManager) {
            throw new AppError("MANAGER_OVERLOADED", { manager: manager.name, deals: count, max: config.maxDealsPerManager },
                `У менеджера ${manager.name} уже ${count} сделок — это максимум`);
        }
    }

    // 422: сумма сделки не меньше стоимости выбранных услуг
    if (serviceIds.length) {
        const services = await Service.findAll({ where: { id: serviceIds } });
        const total = services.reduce((s, x) => s + x.price, 0);
        if (deal.amount < total) {
            throw new AppError("AMOUNT_BELOW_SERVICES", { field: "amount", amount: deal.amount, servicesTotal: total },
                `Сумма сделки (${deal.amount.toLocaleString("ru-RU")} ₸) меньше стоимости услуг (${total.toLocaleString("ru-RU")} ₸)`);
        }
    }
}

// список сделок
router.get("/", asyncHandler(async function (request, response) {
    const managerId = Number(request.query.manager) || null;
    const deals = await Deal.findAll({
        where: managerId ? { managerId } : {},
        include: [
            { model: Manager, attributes: ["name"] },
            { model: Service, attributes: ["name"], through: { attributes: ["quantity"] } }
        ],
        order: [["id", "DESC"]]
    });
    const managers = await Manager.findAll({ raw: true });
    response.render("deals", {
        title: "Сделки", page: "deals",
        deals: deals.map(d => d.get({ plain: true })),
        total: deals.reduce((s, d) => s + d.amount, 0),
        managers: managers.map(m => ({ ...m, active: m.id === managerId })),
        allActive: !managerId
    });
}));

// форма добавления
router.get("/create", asyncHandler(async function (_, response) {
    response.render("deal-form", { title: "Новая сделка", page: "deals", action: "/deals/create", deal: {}, ...(await formData()) });
}));

// добавление
router.post("/create", async function (request, response, next) {
    const model = { title: "Новая сделка", page: "deals", action: "/deals/create", deal: request.body,
        checked: [].concat(request.body.services || []).map(Number) };
    try {
        const { deal, serviceIds } = validateDeal(request.body);     // 422 VALIDATION_ERROR
        await checkDealRules(deal, serviceIds);                      // 409 / 422 бизнес-ошибки
        const created = await Deal.create(deal);                     // validate модели — последняя проверка
        await created.setServices(serviceIds);
        response.redirect("/deals");
    } catch (err) {
        try { Object.assign(model, await formData()); } catch (_) {}
        model.deal = { ...request.body, managerId: Number(request.body.managerId) || null };
        formError(err, response, next, "deal-form", model);
    }
});

// форма редактирования
router.get("/edit/:id", asyncHandler(async function (request, response) {
    const deal = await findDealOrFail(request.params.id);
    const services = await deal.getServices();
    response.render("deal-form", {
        title: "Изменить сделку", page: "deals", action: "/deals/edit",
        deal: deal.get({ plain: true }), checked: services.map(s => s.id), ...(await formData())
    });
}));

// изменение
router.post("/edit", async function (request, response, next) {
    const model = { title: "Изменить сделку", page: "deals", action: "/deals/edit",
        checked: [].concat(request.body.services || []).map(Number) };
    try {
        const found = await findDealOrFail(request.body.id);
        const { deal, serviceIds } = validateDeal(request.body);
        await checkDealRules(deal, serviceIds, found.id);
        await found.update(deal);                       // validate модели Sequelize
        await found.setServices(serviceIds);
        response.redirect("/deals");
    } catch (err) {
        try { Object.assign(model, await formData()); } catch (_) {}
        model.deal = { ...request.body, managerId: Number(request.body.managerId) || null };
        formError(err, response, next, "deal-form", model);
    }
});

// убрать одну услугу из сделки
router.post("/:id/remove-service/:serviceId", asyncHandler(async function (request, response) {
    const deal = await findDealOrFail(request.params.id);
    const services = await deal.getServices();
    for (const service of services) {
        if (service.id === Number(request.params.serviceId)) await service.dealService.destroy();
    }
    response.redirect("/deals");
}));

// удаление
router.post("/delete/:id", asyncHandler(async function (request, response) {
    const deal = await findDealOrFail(request.params.id);
    await deal.destroy();
    response.redirect("/deals");
}));

module.exports = router;
