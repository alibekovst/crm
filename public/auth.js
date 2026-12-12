// ===== Лаба 9. Вход в браузере =====
// После входа сервер выдаёт JWT. Браузер хранит его в localStorage и добавляет
// к каждому запросу к API в заголовке:  Authorization: Bearer <токен>
(function () {
    const KEY = "minicrm_token";

    function getToken() {
        try { return localStorage.getItem(KEY); } catch (e) { return null; }
    }
    function save(token) {
        try { localStorage.setItem(KEY, token); } catch (e) {}
    }

    // JWT = заголовок.данные.подпись. Данные (payload) — это обычный base64, их может прочитать любой,
    // поэтому в токен не кладут пароли. Подделать их нельзя: подпись проверяет сервер.
    function payload(token) {
        try {
            const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
            const bytes = Uint8Array.from(atob(part), c => c.charCodeAt(0));
            return JSON.parse(new TextDecoder().decode(bytes));
        } catch (e) {
            return null;
        }
    }

    // текущий пользователь из токена (или null, если не вошёл или срок истёк)
    function user() {
        const token = getToken();
        if (!token) return null;
        const data = payload(token);
        if (!data || (data.exp && data.exp * 1000 < Date.now())) {
            logout(false);
            return null;
        }
        return data;
    }

    function logout(redirect = true) {
        try { localStorage.removeItem(KEY); } catch (e) {}
        if (redirect) location.href = "/login";
    }

    // запрос к API: сам добавляет токен, возвращает { status, success, data | error }
    async function api(method, url, body, { token } = {}) {
        const headers = { "Accept": "application/json" };
        const useToken = token === undefined ? getToken() : token;
        if (useToken) headers["Authorization"] = "Bearer " + useToken;
        if (body !== undefined) headers["Content-Type"] = "application/json";
        const response = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
        let json;
        try { json = await response.json(); } catch (e) { json = { success: response.ok }; }
        // токен больше не действует (истёк, пользователь удалён) — забываем его
        if (response.status === 401 && useToken && token === undefined) logout(false);
        return { status: response.status, ...json };
    }

    const ruleNames = { syntax: "синтаксис", type: "тип", range: "ограничение", business: "бизнес", db: "база данных" };

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text == null ? "" : String(text);
        return div.innerHTML;
    }

    // показать ответ API в блоке: зелёный — успех, красный — ошибка с кодом, полями и номером запроса
    function showResult(box, res, okHtml) {
        box.hidden = false;
        document.querySelectorAll(".field-error").forEach(s => s.textContent = "");
        document.querySelectorAll(".invalid").forEach(i => i.classList.remove("invalid"));
        if (res.success) {
            box.className = "result result-ok";
            box.innerHTML = okHtml;
            return;
        }
        const e = res.error || { code: "ERROR", message: "Ошибка" };
        box.className = "result result-error";
        let html = `<b>${res.status} · ${escapeHtml(e.code)}</b> — ${escapeHtml(e.message)}`;
        if (Array.isArray(e.details) && e.details.length) {
            html += "<ul>" + e.details.map(d => `<li><span class="rule rule-${d.rule}">${ruleNames[d.rule] || d.rule}</span> ${escapeHtml(d.message)}</li>`).join("") + "</ul>";
            e.details.forEach(d => markField(d.field, d.message));
        } else if (e.details && e.details.field) {
            markField(e.details.field, e.message);
        }
        if (e.requestId) html += `<div class="muted small">Номер запроса: <code>${e.requestId}</code></div>`;
        box.innerHTML = html;
    }

    function markField(field, message) {
        const small = document.querySelector(`.field-error[data-for="${field}"]`);
        if (small) small.textContent = message;
        const input = document.querySelector(`[name="${field}"]`);
        if (input) input.classList.add("invalid");
    }

    const roleNames = { admin: "admin", customer: "customer" };

    // кнопка «Войти» или «Имя (роль) · Выйти» в шапке каждой страницы
    function renderArea() {
        const area = document.getElementById("authArea");
        if (!area) return;
        const u = user();
        if (!u) {
            area.innerHTML = `<a href="/login">Войти</a><a href="/register">Регистрация</a>`;
            return;
        }
        area.innerHTML = `<a href="/profile" class="user-chip"><b>${escapeHtml(u.name)}</b><span class="role role-${u.role}">${roleNames[u.role] || u.role}</span></a>`
            + (u.role === "admin" ? `<a href="/users">Пользователи</a>` : "")
            + `<a href="#" id="logoutLink">Выйти</a>`;
        document.getElementById("logoutLink").addEventListener("click", e => { e.preventDefault(); logout(); });
    }

    window.auth = { getToken, save, logout, user, payload, api, showResult, escapeHtml };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", renderArea);
    else renderArea();
})();
