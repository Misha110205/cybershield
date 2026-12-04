const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = 3000;

// Раздача статических файлов фронтенда из папки public
app.use(express.static(path.join(__dirname, 'public')));

// Чтение JSON-данных из тела запросов (POST / PATCH)
app.use(express.json());

// Подключение к базе данных SQLite (файл blog.db создастся автоматически)
const db = new sqlite3.Database(path.join(__dirname, 'blog.db'), (err) => {
    if (err) {
        console.error('Ошибка подключения к базе данных:', err.message);
    } else {
        console.log('Успешное подключение к базе данных SQLite (blog.db).');
    }
});

// Инициализация таблиц и стартовых данных
db.serialize(() => {
    // 1. Таблица статей (строго по схеме ПР9-10)
    db.run(`
        CREATE TABLE IF NOT EXISTS posts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            date TEXT NOT NULL,
            isoDate TEXT NOT NULL,
            text TEXT NOT NULL,
            tags TEXT DEFAULT '#кибербезопасность',
            likes INTEGER DEFAULT 0
        )
    `);

    // 2. Таблица результатов тестирования
    db.run(`
        CREATE TABLE IF NOT EXISTS test_results (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_name TEXT NOT NULL,
            student_class TEXT NOT NULL,
            score INTEGER NOT NULL,
            total INTEGER NOT NULL,
            percent INTEGER NOT NULL,
            created_at TEXT NOT NULL
        )
    `);

    // 3. Таблица сообщений обратной связи
    db.run(`
        CREATE TABLE IF NOT EXISTS feedback (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT DEFAULT '',
            topic TEXT NOT NULL,
            message TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    `);

    // Начальное наполнение таблицы posts, если она пустая
    db.get('SELECT COUNT(*) AS count FROM posts', (err, row) => {
        if (err) {
            console.error('Ошибка проверки таблицы posts:', err.message);
            return;
        }
        if (row && row.count === 0) {
            const insert = 'INSERT INTO posts (title, date, isoDate, text, tags, likes) VALUES (?, ?, ?, ?, ?, ?)';
            const seedPosts = [
                [
                    'Надёжные пароли и менеджеры паролей',
                    '15 сентября 2026',
                    '2026-09-15',
                    'Минимальная безопасная длина пароля — 12–14 символов с комбинацией строчных и заглавных букв, цифр и спецсимволов. Никогда не используйте один пароль на разных сайтах: утечка на одном сервисе откроет доступ к остальным. Используйте менеджер паролей или длинные парольные фразы.',
                    '#пароли #защита #2fa',
                    4
                ],
                [
                    'Двухфакторная аутентификация (2FA)',
                    '12 сентября 2026',
                    '2026-09-12',
                    'Второй фактор защиты остановит взломщика, даже если он узнал ваш пароль. Приложения-аутентификаторы (TOTP) надёжнее обычных SMS. Обязательно включите 2FA на основной почте, Госуслугах, в мессенджерах и банковских приложениях и никогда не диктуйте коды третьим лицам.',
                    '#2fa #аккаунт #приватность',
                    6
                ],
                [
                    'Как распознать фишинговый сайт',
                    '10 сентября 2026',
                    '2026-09-10',
                    'Поддельные копии известных сервисов выдаёт адресная строка. Всегда проверяйте основной домен перед первым слэшем: в ссылке vk.com.check-id.ru настоящий сайт — check-id.ru. Обращайте внимание на подмену букв (0 вместо O) и помните, что значок HTTPS шифрует трафик, но не гарантирует честность сайта.',
                    '#фишинг #мошенники #ссылки',
                    8
                ],
                [
                    'Социальная инженерия в мессенджерах',
                    '8 сентября 2026',
                    '2026-09-08',
                    'Мошенники давят на эмоции: страх, спешку или желание получить бесплатный подарок. Фразы «срочно» и «аккаунт удалят через 10 минут» — главный маркер манипуляции. Если друг внезапно просит перевести деньги — обязательно перезвоните ему голосом.',
                    '#мошенники #мессенджеры #обман',
                    5
                ],
                [
                    'Вредоносные файлы и обновления системы',
                    '5 сентября 2026',
                    '2026-09-05',
                    'Опасные расширения для Windows: .exe, .bat, .cmd, .scr, .vbs, .msi. Злоумышленники часто маскируют вирусы под фото через двойные расширения вроде photo.jpg.exe. Регулярно обновляйте ОС и браузер — обновления закрывают реальные уязвимости.',
                    '#вирусы #устройства #обновления',
                    3
                ],
                [
                    'Безопасность в публичном Wi-Fi',
                    '2 сентября 2026',
                    '2026-09-02',
                    'В открытых сетях кафе и торговых центров злоумышленник может создать поддельную точку доступа. Не заходите в онлайн-банк и не вводите данные карты через незащищённый Wi-Fi — для важных операций лучше переключиться на мобильный интернет.',
                    '#wifi #сеть #безопасность',
                    2
                ]
            ];

            seedPosts.forEach((p) => db.run(insert, p));
            console.log('Стартовые статьи по кибербезопасности добавлены в blog.db.');
        }
    });
});

// =========================================================
// REST API ДЛЯ СТАТЕЙ (/api/posts) — ПР8 + ПР9-10
// =========================================================

// 1. Получить все статьи (GET /api/posts)
app.get('/api/posts', (req, res) => {
    const sql = 'SELECT * FROM posts ORDER BY id DESC';
    db.all(sql, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// 2. Получить одну статью по ID (GET /api/posts/:id) — ПР8 Задание 4.1
app.get('/api/posts/:id', (req, res) => {
    const postId = Number(req.params.id);
    if (Number.isNaN(postId)) {
        return res.status(400).json({ error: 'Некорректный ID статьи' });
    }
    db.get('SELECT * FROM posts WHERE id = ?', [postId], (err, row) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (!row) {
            return res.status(404).json({ error: 'Статья с таким ID не найдена' });
        }
        res.json(row);
    });
});

// 3. Добавить новую статью (POST /api/posts) — ПР8 + ПР9-10
app.post('/api/posts', (req, res) => {
    const { title, date, isoDate, text, tags } = req.body;

    if (!title || !text) {
        return res.status(400).json({ error: 'Заголовок и текст статьи обязательны!' });
    }

    const today = new Date();
    const finalDate = date || today.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
    const finalIso = isoDate || today.toISOString().split('T')[0];
    const finalTags = (tags && tags.trim()) ? tags.trim() : '#кибербезопасность';

    const sql = 'INSERT INTO posts (title, date, isoDate, text, tags) VALUES (?, ?, ?, ?, ?)';
    const params = [title.trim(), finalDate, finalIso, text.trim(), finalTags];

    db.run(sql, params, function (err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        console.log('Сервер сохранил новую статью в SQLite:', title.trim());
        res.status(201).json({
            id: this.lastID,
            title: title.trim(),
            date: finalDate,
            isoDate: finalIso,
            text: text.trim(),
            tags: finalTags,
            likes: 0
        });
    });
});

// 4. Поставить лайк статье (PATCH /api/posts/:id/like) — ПР9-10 Задание 3.3
app.patch('/api/posts/:id/like', (req, res) => {
    const postId = Number(req.params.id);
    if (Number.isNaN(postId)) {
        return res.status(400).json({ error: 'Некорректный ID статьи' });
    }

    const sql = 'UPDATE posts SET likes = likes + 1 WHERE id = ?';
    db.run(sql, [postId], function (err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (this.changes === 0) {
            return res.status(404).json({ error: 'Статья не найдена' });
        }
        db.get('SELECT likes FROM posts WHERE id = ?', [postId], (err2, row) => {
            if (err2) {
                return res.status(500).json({ error: err2.message });
            }
            res.json({ message: 'Лайк засчитан', changes: this.changes, likes: row ? row.likes : 0 });
        });
    });
});

// 5. Удалить статью по ID (DELETE /api/posts/:id) — ПР8 Задание 4.3
app.delete('/api/posts/:id', (req, res) => {
    const postId = Number(req.params.id);
    if (Number.isNaN(postId)) {
        return res.status(400).json({ error: 'Некорректный ID статьи' });
    }

    db.run('DELETE FROM posts WHERE id = ?', [postId], function (err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (this.changes === 0) {
            return res.status(404).json({ error: 'Статья с таким ID не найдена' });
        }
        res.status(200).json({ message: 'Статья успешно удалена', id: postId });
    });
});

// =========================================================
// REST API ДЛЯ ТЕСТОВ И ОБРАТНОЙ СВЯЗИ (ЖУРНАЛ В SQLITE)
// =========================================================

app.get('/api/results', (req, res) => {
    db.all('SELECT * FROM test_results ORDER BY id DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/results', (req, res) => {
    const { student_name, student_class, score, total, percent } = req.body;
    if (!student_name || !student_class) {
        return res.status(400).json({ error: 'Укажите имя и класс' });
    }
    const createdAt = new Date().toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
    const sql = 'INSERT INTO test_results (student_name, student_class, score, total, percent, created_at) VALUES (?, ?, ?, ?, ?, ?)';
    db.run(sql, [student_name, student_class, score, total, percent, createdAt], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json({
            id: this.lastID,
            student_name,
            student_class,
            score,
            total,
            percent,
            created_at: createdAt
        });
    });
});

app.delete('/api/results', (req, res) => {
    db.run('DELETE FROM test_results', [], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Результаты очищены' });
    });
});

app.get('/api/feedback', (req, res) => {
    db.all('SELECT * FROM feedback ORDER BY id DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/feedback', (req, res) => {
    const { name, email, topic, message } = req.body;
    if (!name || !message) {
        return res.status(400).json({ error: 'Имя и сообщение обязательны' });
    }
    const createdAt = new Date().toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
    const sql = 'INSERT INTO feedback (name, email, topic, message, created_at) VALUES (?, ?, ?, ?, ?)';
    db.run(sql, [name, email || '', topic || 'Вопрос по теории', message, createdAt], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json({
            id: this.lastID,
            name,
            email: email || '',
            topic: topic || 'Вопрос по теории',
            message,
            created_at: createdAt
        });
    });
});

app.delete('/api/feedback', (req, res) => {
    db.run('DELETE FROM feedback', [], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Сообщения очищены' });
    });
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`Сервер и API «КиберЩит» запущены: http://localhost:${PORT}`);
    console.log(`Проверка JSON API статей: http://localhost:${PORT}/api/posts`);
});
