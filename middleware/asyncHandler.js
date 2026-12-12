// Обёртка для async-обработчиков: любая ошибка внутри уходит в общий обработчик ошибок
module.exports = fn => (request, response, next) => Promise.resolve(fn(request, response, next)).catch(next);
