// ===== Лаба 8. Бизнес-ошибки =====
// Все ошибки сервиса в одном месте: код ошибки -> HTTP-статус и понятный текст.
// В коде пишем просто: throw new AppError("CLIENT_NOT_FOUND")

const catalog = {
    // 400 Bad Request — сам запрос составлен неправильно
    INVALID_JSON:        [400, "Тело запроса не является корректным JSON"],
    UNSUPPORTED_BODY:    [400, "Данные нужно отправлять в формате JSON (Content-Type: application/json)"],
    INVALID_ID:          [400, "Неверный формат идентификатора"],
    AUTH_VALIDATION_ERROR: [400, "Проверьте поля: данные для регистрации или входа заполнены неверно"],

    // 401 Unauthorized — не выполнен вход
    AUTH_REQUIRED:       [401, "Нужно войти: передайте токен в заголовке Authorization"],
    INVALID_TOKEN:       [401, "Токен недействителен, войдите заново"],
    TOKEN_EXPIRED:       [401, "Срок действия токена истёк, войдите заново"],
    INVALID_CREDENTIALS: [401, "Неверный email или пароль"],
    WRONG_PASSWORD:      [401, "Текущий пароль введён неверно"],

    // 403 Forbidden — вход выполнен, но прав не хватает
    FORBIDDEN:           [403, "Недостаточно прав для этого действия"],

    // 404 Not Found — такого объекта нет
    CLIENT_NOT_FOUND:    [404, "Клиент не найден"],
    TASK_NOT_FOUND:      [404, "Задача не найдена"],
    DEAL_NOT_FOUND:      [404, "Сделка не найдена"],
    ROUTE_NOT_FOUND:     [404, "Такой страницы или адреса API нет"],
    USER_NOT_FOUND:      [404, "Пользователь не найден"],

    // 409 Conflict — операция противоречит текущему состоянию данных
    CLIENT_EMAIL_EXISTS:    [409, "Клиент с таким email уже есть"],
    EMAIL_TAKEN:            [409, "Пользователь с таким email уже зарегистрирован"],
    LAST_ADMIN:             [409, "Нельзя снять роль admin или удалить самого себя"],
    CLIENT_STATUS_CONFLICT: [409, "Сделка с клиентом уже закрыта, статус менять нельзя"],
    CLIENT_HAS_OPEN_TASKS:  [409, "У клиента есть открытые задачи, сначала закройте их"],
    CLIENT_LOST:            [409, "Клиент в статусе «Отказ», сделку с ним создать нельзя"],
    MANAGER_OVERLOADED:     [409, "У менеджера уже максимум сделок"],

    // 422 Unprocessable Content — запрос понятен, но данные не проходят проверку
    VALIDATION_ERROR:         [422, "Данные не прошли проверку"],
    BUDGET_REQUIRED_FOR_DEAL: [422, "Для статуса «Сделка» нужно указать бюджет больше нуля"],
    DUE_DATE_IN_PAST:         [422, "Срок открытой задачи не может быть в прошлом"],
    UNKNOWN_CLIENT:           [422, "Такого клиента нет в базе"],
    UNKNOWN_MANAGER:          [422, "Такого менеджера нет"],
    AMOUNT_BELOW_SERVICES:    [422, "Сумма сделки меньше стоимости выбранных услуг"],

    // 429 Too Many Requests — слишком много запросов подряд
    TOO_MANY_REQUESTS:   [429, "Слишком много запросов, подождите несколько секунд"],

    // 500 Internal Server Error — непредвиденная ошибка в коде
    INTERNAL_ERROR:      [500, "Внутренняя ошибка сервера. Мы уже разбираемся"],

    // 503 Service Unavailable — сервис временно недоступен
    DATABASE_UNAVAILABLE: [503, "База данных временно недоступна, попробуйте позже"],
    MAINTENANCE:          [503, "Идут технические работы, попробуйте позже"]
};

class AppError extends Error {
    // code — ключ из каталога, details — подробности (например, ошибки по полям)
    constructor(code, details = null, message = null) {
        const [status, defaultMessage] = catalog[code] || catalog.INTERNAL_ERROR;
        super(message || defaultMessage);
        this.code = catalog[code] ? code : "INTERNAL_ERROR";
        this.status = status;
        this.details = details;
        this.expected = true;      // ожидаемая ошибка: клиенту можно показать текст
    }
}

module.exports = { AppError, catalog };
