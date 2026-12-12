// Хелперы Handlebars — функции, которые возвращают строку (или html) прямо в шаблон
const Handlebars = require("handlebars");
const { statuses } = require("./models/Client");

module.exports = {
    // хелпер без параметров: текущее время
    getTime() {
        const myDate = new Date();
        const hour = myDate.getHours();
        let minute = myDate.getMinutes();
        let second = myDate.getSeconds();
        if (minute < 10) minute = "0" + minute;
        if (second < 10) second = "0" + second;
        return `${hour}:${minute}:${second}`;
    },

    // хелпер с параметром: 350000 -> "350 000 ₸"
    formatMoney(value) {
        return Number(value).toLocaleString("ru-RU") + " ₸";
    },

    // "2026-09-02" -> "02.09.2026"
    formatDate(value) {
        if (!value) return "—";
        const [y, m, d] = String(value).slice(0, 10).split("-");
        return `${d}.${m}.${y}`;
    },

    // возвращает html, поэтому оборачиваем в SafeString
    statusBadge(status) {
        const text = statuses[status] || status;
        return new Handlebars.SafeString(`<span class="badge badge-${status}">${text}</span>`);
    },

    // из массива строк создаёт html-список
    createStringList(array) {
        let result = "";
        for (let i = 0; i < array.length; i++) {
            result += `<li>${Handlebars.escapeExpression(array[i])}</li>`;
        }
        return new Handlebars.SafeString(`<ul class="tags">${result}</ul>`);
    },

    // дата и время записи журнала: 07.11.2026 14:05
    formatDateTime(value) {
        return new Date(value).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    },

    // есть ли значение в массиве (для отмеченных галочек услуг)
    includes(array, value) {
        return Array.isArray(array) && array.includes(value);
    },

    // сравнение (для выделения активного пункта меню)
    eq(a, b) {
        return a === b;
    }
};
