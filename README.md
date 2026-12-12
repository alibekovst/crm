# Мини-CRM — Лабораторная работа №9. Аутентификация и авторизация

Веб-сервис на Node.js + Express для учёта клиентов агентства. Проект продолжает предыдущие лабораторные
(Express, шаблонизаторы, базы данных, валидация и обработка ошибок). В лабораторной №9 добавлены
регистрация, вход по JWT и разграничение доступа по ролям **admin** и **customer**.

## Технологии
- Node.js, Express
- MongoDB + Mongoose — пользователи, клиенты, журнал действий
- MySQL (mysql2, Sequelize) — задачи и сделки
- **bcryptjs** — хэширование паролей
- **jsonwebtoken** — JWT-токены
- Шаблоны Handlebars, EJS, Pug — страницы сайта

## Роли
| Роль | Что может |
|---|---|
| **customer** | роль по умолчанию: смотрит данные, открывает и меняет свой профиль |
| **admin** | добавляет, меняет и удаляет клиентов, управляет пользователями и ролями |

При регистрации роль всегда `customer`, даже если в запросе прислать `"role": "admin"`.
Роль admin выдаётся только надёжным способом:
- первого администратора создаёт сервер при запуске (`db/seedUsers.js`, данные в `config.js`);
- дальше роль назначает только admin: `PATCH /api/users/:id/role`.

## API
| № | Метод | Маршрут | Доступ |
|---|---|---|---|
| 1 | POST | `/api/register` | все пользователи |
| 2 | POST | `/api/login` | все пользователи |
| 3 | GET | `/api/clients` | все пользователи |
| 4 | GET | `/api/profile` | после входа (любая роль) |
| 5 | POST | `/api/clients` | только admin |
| 6 | PUT | `/api/clients/:id` | только admin |
| 7 | DELETE | `/api/clients/:id` | только admin |

Дополнительно: `PUT /api/profile` — изменить своё имя и пароль; `GET /api/users`, `PATCH /api/users/:id/role`,
`DELETE /api/users/:id` — управление пользователями (только admin).

Токен передаётся в заголовке:
```
Authorization: Bearer <JWT-токен>
```

### Пример: регистрация
```http
POST /api/register
Content-Type: application/json

{ "name": "Асель", "email": "asel@mail.kz", "password": "secret123", "role": "customer" }
```
Ответ `201 Created`:
```json
{ "success": true, "data": { "user": { "id": "...", "name": "Асель", "email": "asel@mail.kz", "role": "customer" } } }
```

### Пример: вход
```http
POST /api/login
Content-Type: application/json

{ "email": "asel@mail.kz", "password": "secret123" }
```
Ответ `200 OK`:
```json
{ "success": true, "data": { "token": "eyJhbGciOiJIUzI1NiIs...", "tokenType": "Bearer", "expiresIn": "2h", "user": { "role": "customer" } } }
```

### Формат ошибок
```json
{ "success": false, "error": { "code": "FORBIDDEN", "message": "Недостаточно прав: нужна роль «admin», у вас «customer»", "details": {}, "requestId": "a1b2c3d4" } }
```

## Как это устроено
| Файл | Что делает |
|---|---|
| `models/User.js` | модель пользователя: имя, email (уникальный), пароль (bcrypt-хэш), роль |
| `routes/auth.js` | регистрация, вход, профиль, управление пользователями |
| `validators/user.js` | проверка полей: пустые поля и неверный email → 400 |
| `middleware/authenticate.js` | Authentication: токен из `Authorization` → проверка подписи `jwt.verify` → `req.user`; иначе **401** |
| `middleware/authorize.js` | Authorization: `authorize("admin")` проверяет роль; иначе **403** |
| `routes/api.js` | ресурс «клиенты» с проверкой прав |
| `db/seedUsers.js` | создание первого администратора и демо-пользователя |
| `public/auth.js` | вход в браузере: токен хранится в `localStorage` |

## Тестирование
| № | Сценарий | Ожидается |
|---|---|---|
| 1 | Регистрация нового пользователя | 201 Created |
| 2 | Регистрация с неверным email | 400 Bad Request |
| 3 | Верный логин и пароль | 200 OK + JWT |
| 4 | Неверный пароль | 401 Unauthorized |
| 5 | Профиль без токена | 401 Unauthorized |
| 6 | Профиль с токеном customer | 200 OK |
| 7 | Customer добавляет клиента | 403 Forbidden |
| 8 | Admin добавляет клиента | 201 Created |
| 9 | Admin удаляет клиента | 200 OK |
| 10 | Запрос с недействительным JWT | 401 Unauthorized |

**Postman:** импортировать `postman_collection.json` → Run collection. Все 10 тестов проходят (19 проверок).

**Браузер:** страница http://localhost:3000/lab9 → «Запустить 10 тестов».

## Запуск
1. Установить Node.js, MongoDB и MySQL (пароль root для MySQL указать в `config.js`, по умолчанию `123456`).
2. В папке проекта:
```
npm install
npm start
```
3. Открыть http://localhost:3000

Страницы: «Вход» (`/login`), «Регистрация» (`/register`), «Профиль» (`/profile`), «Пользователи» (`/users`, только admin).

### Демо-аккаунты
Создаются при первом запуске:
- admin: `admin@minicrm.kz` / `admin123`
- customer: `customer@minicrm.kz` / `customer123`

## Структура проекта
```
app.js                 запуск сервера, подключение маршрутов
config.js              настройки (базы данных, JWT, первый admin)
models/                модели Mongoose: User, Client
routes/                маршруты: auth.js, api.js, страницы, задачи, сделки
middleware/            authenticate, authorize, обработка ошибок, лимит запросов
validators/            проверка входных данных
errors/                каталог ошибок
db/                    подключение к MongoDB, MySQL, Sequelize и начальные данные
views/                 шаблоны страниц (Handlebars, EJS, Pug)
public/                стили и скрипты браузера
postman_collection.json  тесты для Postman
```
