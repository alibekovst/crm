// ===== Лаба 8. Служебные маршруты =====
const express = require("express");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const asyncHandler = require("../middleware/asyncHandler");

const router = express.Router();

// включить / выключить режим технических работ (только администратор)
// пока режим включён, все страницы и API отвечают 503 MAINTENANCE
router.post("/maintenance", authenticate, authorize("admin"), function (request, response) {
    request.app.locals.maintenance = Boolean(request.body && request.body.enabled);
    response.send({ success: true, data: { maintenance: request.app.locals.maintenance } });
});

// демонстрация непредвиденной ошибки (500): в коде обращение к свойству undefined -> TypeError
router.get("/demo-crash", asyncHandler(async function () {
    const report = undefined;
    return report.total;     // TypeError: Cannot read properties of undefined
}));

module.exports = router;
