// Помощник для валидации: собирает ВСЕ ошибки сразу, а не только первую.
// rule — тип валидации из лекции:
//   syntax — синтаксическая (формат: email, телефон, дата)
//   type   — типовая (число, строка, массив)
//   range  — ограничения (длина, диапазон, список допустимых значений)
const { AppError } = require("../errors/AppError");

const ruleNames = { syntax: "синтаксис", type: "тип", range: "ограничение", business: "бизнес", db: "база данных" };

class Checker {
    constructor() {
        this.errors = [];
    }
    add(field, rule, message) {
        // по одному полю показываем только первую ошибку
        if (!this.errors.some(e => e.field === field)) this.errors.push({ field, rule, message });
    }
    has(field) {
        return this.errors.some(e => e.field === field);
    }
    // если есть ошибки — 422 VALIDATION_ERROR со списком полей
    throwIfErrors(code = "VALIDATION_ERROR") {
        if (this.errors.length) throw new AppError(code, this.errors);
    }
}

module.exports = { Checker, ruleNames };
