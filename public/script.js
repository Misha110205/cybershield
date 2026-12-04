document.addEventListener("DOMContentLoaded", () => {
    const toastContainer = document.getElementById("toastContainer");

    function showToast(message) {
        const toast = document.createElement("div");
        toast.className = "toast";
        toast.textContent = message;
        toastContainer.appendChild(toast);
        setTimeout(() => toast.remove(), 3200);
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // =========================================================
    // 1. НАВИГАЦИЯ И МОБИЛЬНОЕ МЕНЮ
    // =========================================================
    const navButtons = document.querySelectorAll(".nav-btn");
    const pageViews = document.querySelectorAll(".page-view");
    const mainNav = document.getElementById("mainNav");
    const burgerBtn = document.getElementById("burgerBtn");

    function navigateTo(pageId) {
        pageViews.forEach((view) => {
            view.classList.toggle("active", view.id === `view-${pageId}`);
        });
        navButtons.forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.nav === pageId);
        });
        mainNav.classList.remove("open");
        window.scrollTo({ top: 0, behavior: "smooth" });
        if (pageId === "admin") {
            loadAdminData();
        }
    }

    document.addEventListener("click", (e) => {
        const trigger = e.target.closest("[data-nav]");
        if (trigger) {
            navigateTo(trigger.dataset.nav);
        }
    });

    burgerBtn.addEventListener("click", () => {
        mainNav.classList.toggle("open");
    });

    // =========================================================
    // 2. ПЕРЕКЛЮЧАТЕЛЬ ТЕМЫ
    // =========================================================
    const themeToggle = document.getElementById("themeToggle");
    const themeIcon = document.getElementById("themeIcon");

    if (localStorage.getItem("cybershield_theme") === "light") {
        document.body.classList.add("light-theme");
        themeIcon.textContent = "🌙";
    }

    themeToggle.addEventListener("click", () => {
        document.body.classList.toggle("light-theme");
        const isLight = document.body.classList.contains("light-theme");
        themeIcon.textContent = isLight ? "🌙" : "☀️";
        localStorage.setItem("cybershield_theme", isLight ? "light" : "dark");
    });

    // =========================================================
    // 3. ЧЕК-ЛИСТ НА ГЛАВНОЙ
    // =========================================================
    const checklistItems = [
        { id: "c1", text: "Использую разные пароли для почты и соцсетей" },
        { id: "c2", text: "Включена двухфакторная аутентификация (2FA)" },
        { id: "c3", text: "Проверяю адрес сайта перед вводом логина" },
        { id: "c4", text: "Не открываю подозрительные файлы .exe / .scr" },
        { id: "c5", text: "Регулярно обновляю систему и браузер" },
        { id: "c6", text: "Не публикую адрес и документы в открытом доступе" }
    ];

    let checkedState = JSON.parse(localStorage.getItem("cybershield_checklist")) || {};
    const checklistContainer = document.getElementById("checklistContainer");
    const checklistBar = document.getElementById("checklistBar");
    const checklistPercent = document.getElementById("checklistPercent");

    function renderChecklist() {
        checklistContainer.innerHTML = "";
        let doneCount = 0;

        checklistItems.forEach((item) => {
            const isDone = Boolean(checkedState[item.id]);
            if (isDone) doneCount++;

            const label = document.createElement("label");
            label.className = `check-item ${isDone ? "done" : ""}`;
            label.innerHTML = `
                <input type="checkbox" ${isDone ? "checked" : ""} data-check-id="${item.id}">
                <span>${escapeHtml(item.text)}</span>
            `;
            checklistContainer.appendChild(label);
        });

        const pct = Math.round((doneCount / checklistItems.length) * 100);
        checklistBar.style.width = `${pct}%`;
        checklistPercent.textContent = `${pct}%`;
    }

    checklistContainer.addEventListener("change", (e) => {
        const input = e.target.closest("input[data-check-id]");
        if (!input) return;
        checkedState[input.dataset.checkId] = input.checked;
        localStorage.setItem("cybershield_checklist", JSON.stringify(checkedState));
        renderChecklist();
    });

    renderChecklist();

    // =========================================================
    // 4. АСИНХРОННАЯ РАБОТА СО СТАТЬЯМИ (FETCH API + SQLITE) — ПР9-10
    // =========================================================
    let allArticles = [];
    const postsContainer = document.getElementById("postsContainer");
    const searchInput = document.getElementById("searchInput");
    const homePostsCount = document.getElementById("homePostsCount");
    const addForm = document.getElementById("addArticleForm");
    const postTitleInput = document.getElementById("postTitle");
    const postTextInput = document.getElementById("postText");
    const postTagsInput = document.getElementById("postTags");

    function renderArticles(articlesArray) {
        postsContainer.innerHTML = "";

        if (articlesArray.length === 0) {
            postsContainer.innerHTML = '<div class="glass-card"><p class="muted">Ничего не найдено.</p></div>';
            return;
        }

        articlesArray.forEach((article) => {
            const likes = Number(article.likes) || 0;
            const articleHtml = `
                <article class="glass-card article-card" data-id="${article.id}">
                    <div class="article-meta">
                        <span>ID #${article.id}</span>
                        <time datetime="${escapeHtml(article.isoDate)}">${escapeHtml(article.date)}</time>
                    </div>
                    <h3>${escapeHtml(article.title)}</h3>
                    <p class="article-text short">${escapeHtml(article.text)}</p>
                    <button class="read-more-link" type="button">Читать далее</button>
                    <p class="article-tags">${escapeHtml(article.tags || '#кибербезопасность')}</p>
                    <div class="article-footer">
                        <button class="like-btn ${likes > 0 ? 'liked' : ''}" type="button" data-like-id="${article.id}">
                            ❤ Лайк (<span class="like-count">${likes}</span>)
                        </button>
                        <button class="btn btn-danger-outline btn-sm" type="button" data-delete-id="${article.id}">
                            🗑 Удалить
                        </button>
                    </div>
                </article>
            `;
            postsContainer.insertAdjacentHTML("beforeend", articleHtml);
        });
    }

    // Загрузка статей с сервера Express.js (GET /api/posts)
    async function loadArticlesFromServer() {
        try {
            const response = await fetch("/api/posts");
            if (!response.ok) throw new Error("Ошибка HTTP " + response.status);
            allArticles = await response.json();
            homePostsCount.textContent = allArticles.length;
            renderArticles(allArticles);
        } catch (error) {
            console.error("Не удалось загрузить статьи с сервера:", error);
            postsContainer.innerHTML = `
                <div class="glass-card">
                    <h3>Нет соединения с сервером Express.js</h3>
                    <p class="muted">Запустите сервер в терминале VS Code командой <code>node server.js</code> и откройте <code>http://localhost:3000</code>.</p>
                </div>
            `;
        }
    }

    // Живой поиск по массиву allArticles (заголовок + текст + теги)
    searchInput.addEventListener("input", () => {
        const query = searchInput.value.toLowerCase().trim();
        const filtered = allArticles.filter((article) => {
            const inTitle = article.title.toLowerCase().includes(query);
            const inText = article.text.toLowerCase().includes(query);
            const inTags = (article.tags || "").toLowerCase().includes(query);
            return inTitle || inText || inTags;
        });
        renderArticles(filtered);
    });

    // Добавление новой статьи (POST /api/posts)
    addForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const titleValue = postTitleInput.value.trim();
        const textValue = postTextInput.value.trim();
        const tagsValue = postTagsInput.value.trim() || "#кибербезопасность";

        if (titleValue.length < 5 || textValue.length < 10) {
            alert("Пожалуйста, заполните заголовок (от 5 симв.) и текст (от 10 симв.)!");
            return;
        }

        const today = new Date();
        const formattedDate = today.toLocaleDateString("ru-RU", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
        const isoDate = today.toISOString().split("T")[0];

        const articleData = {
            title: titleValue,
            date: formattedDate,
            isoDate: isoDate,
            text: textValue,
            tags: tagsValue
        };

        try {
            const response = await fetch("/api/posts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(articleData)
            });

            if (response.ok) {
                const createdArticle = await response.json();
                allArticles.unshift(createdArticle);
                homePostsCount.textContent = allArticles.length;
                searchInput.value = "";
                renderArticles(allArticles);
                addForm.reset();
                showToast("Статья сохранена в базу данных SQLite!");
            } else {
                const errData = await response.json();
                alert(errData.error || "Ошибка при сохранении статьи на сервере.");
            }
        } catch (error) {
            console.error("Сетевая ошибка:", error);
            showToast("Ошибка соединения с сервером Express.js");
        }
    });

    // Делегирование кликов: Лайк (PATCH), Удаление (DELETE), Читать далее
    postsContainer.addEventListener("click", async (event) => {
        // 1. Читать далее / Свернуть
        const readBtn = event.target.closest(".read-more-link");
        if (readBtn) {
            const textBlock = readBtn.previousElementSibling;
            textBlock.classList.toggle("short");
            readBtn.textContent = textBlock.classList.contains("short") ? "Читать далее" : "Свернуть";
            return;
        }

        // 2. Лайк статьи (PATCH /api/posts/:id/like)
        const likeBtn = event.target.closest("[data-like-id]");
        if (likeBtn) {
            const postId = Number(likeBtn.dataset.likeId);
            try {
                const response = await fetch(`/api/posts/${postId}/like`, { method: "PATCH" });
                if (response.ok) {
                    const data = await response.json();
                    const item = allArticles.find((a) => a.id === postId);
                    if (item) item.likes = data.likes;
                    const countSpan = likeBtn.querySelector(".like-count");
                    if (countSpan) countSpan.textContent = data.likes;
                    likeBtn.classList.add("liked");
                }
            } catch (error) {
                console.error("Ошибка лайка:", error);
            }
            return;
        }

        // 3. Удаление статьи (DELETE /api/posts/:id)
        const delBtn = event.target.closest("[data-delete-id]");
        if (delBtn) {
            const postId = Number(delBtn.dataset.deleteId);
            if (!confirm("Удалить эту статью из базы данных SQLite?")) return;
            try {
                const response = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
                if (response.ok) {
                    allArticles = allArticles.filter((a) => a.id !== postId);
                    homePostsCount.textContent = allArticles.length;
                    renderArticles(allArticles);
                    showToast("Статья удалена из базы данных");
                }
            } catch (error) {
                console.error("Ошибка удаления:", error);
            }
        }
    });

    loadArticlesFromServer();

    // =========================================================
    // 5. ПРАКТИКУМ 1: АНАЛИЗАТОР И ГЕНЕРАТОР ПАРОЛЕЙ
    // =========================================================
    const pwdInput = document.getElementById("pwdInput");
    const pwdBar = document.getElementById("pwdBar");
    const pwdLabel = document.getElementById("pwdLabel");
    const pwdCrackTime = document.getElementById("pwdCrackTime");
    const pwdGenBtn = document.getElementById("pwdGenBtn");
    const pwdClearBtn = document.getElementById("pwdClearBtn");
    const pwdCopyBtn = document.getElementById("pwdCopyBtn");

    function analyzePassword(pwd) {
        const rules = {
            len: pwd.length >= 12,
            lower: /[a-zа-яё]/.test(pwd),
            upper: /[A-ZА-ЯЁ]/.test(pwd),
            num: /[0-9]/.test(pwd),
            sym: /[^A-Za-zА-Яа-яЁё0-9]/.test(pwd)
        };

        let score = 0;
        Object.entries(rules).forEach(([key, ok]) => {
            if (ok) score++;
            const li = document.querySelector(`#pwdRules li[data-rule="${key}"]`);
            if (li) li.classList.toggle("met", ok);
        });

        pwdBar.style.width = `${(score / 5) * 100}%`;

        if (!pwd) {
            pwdLabel.textContent = "Ожидание ввода...";
            pwdCrackTime.textContent = "Время взлома: —";
            pwdBar.style.background = "#ef4444";
        } else if (score <= 2 || pwd.length < 7) {
            pwdLabel.textContent = "Очень слабый пароль";
            pwdCrackTime.textContent = "Время взлома: мгновенно";
            pwdBar.style.background = "#ef4444";
        } else if (score === 3) {
            pwdLabel.textContent = "Средний пароль — можно усилить";
            pwdCrackTime.textContent = "Время взлома: несколько часов";
            pwdBar.style.background = "#f59e0b";
        } else if (score === 4) {
            pwdLabel.textContent = "Хороший пароль";
            pwdCrackTime.textContent = "Время взлома: несколько лет";
            pwdBar.style.background = "#06b6d4";
        } else {
            pwdLabel.textContent = "Отличный, надёжный пароль!";
            pwdCrackTime.textContent = "Время взлома: сотни лет";
            pwdBar.style.background = "#10b981";
        }
    }

    pwdInput.addEventListener("input", () => analyzePassword(pwdInput.value));

    pwdGenBtn.addEventListener("click", () => {
        const lower = "abcdefghijkmnopqrstuvwxyz";
        const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
        const digits = "23456789";
        const syms = "!@#$%&*?";
        const all = lower + upper + digits + syms;

        const required = [
            lower[Math.floor(Math.random() * lower.length)],
            upper[Math.floor(Math.random() * upper.length)],
            digits[Math.floor(Math.random() * digits.length)],
            syms[Math.floor(Math.random() * syms.length)]
        ];
        for (let i = required.length; i < 15; i++) {
            required.push(all[Math.floor(Math.random() * all.length)]);
        }
        for (let i = required.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [required[i], required[j]] = [required[j], required[i]];
        }
        pwdInput.value = required.join("");
        analyzePassword(pwdInput.value);
        showToast("Сгенерирован надёжный пароль");
    });

    pwdClearBtn.addEventListener("click", () => {
        pwdInput.value = "";
        analyzePassword("");
    });

    pwdCopyBtn.addEventListener("click", () => {
        if (!pwdInput.value) {
            showToast("Сначала введите или сгенерируйте пароль");
            return;
        }
        navigator.clipboard.writeText(pwdInput.value).then(() => showToast("Пароль скопирован!"));
    });

    // =========================================================
    // 6. ПРАКТИКУМ 2: ДЕТЕКТОР ФИШИНГА
    // =========================================================
    const phishCases = [
        {
            context: "SMS: «Вам одобрена школьная выплата! Войдите срочно»",
            url: "http://g0suslugi-vyplata2026.ru/login",
            isPhishing: true,
            reason: "Цифра 0 вместо буквы o в слове g0suslugi, посторонний домен и отсутствие HTTPS."
        },
        {
            context: "Переход на официальный портал Госуслуг из закладок",
            url: "https://www.gosuslugi.ru/",
            isPhishing: false,
            reason: "Официальный домен gosuslugi.ru и защищённое соединение HTTPS."
        },
        {
            context: "Сообщение в Telegram: «Дарю Telegram Premium на год! Жми!»",
            url: "https://t-me-gift-premium.xyz/auth",
            isPhishing: true,
            reason: "Фальшивый домен .xyz и приманка с бесплатным подарком для кражи аккаунта."
        },
        {
            context: "Письмо: «Ваш профиль ВКонтакте заблокируют через 10 минут»",
            url: "https://vk.com.security-restore-id.net/check",
            isPhishing: true,
            reason: "Настоящий домен — security-restore-id.net, а vk.com указан как поддомен."
        },
        {
            context: "Статья в русскоязычной Википедии",
            url: "https://ru.wikipedia.org/wiki/Кибербезопасность",
            isPhishing: false,
            reason: "Настоящий домен wikipedia.org и безопасный протокол HTTPS."
        },
        {
            context: "Сообщение от «банка»: «Подтвердите отмену перевода по ссылке»",
            url: "https://sber-online-cancel-pay.info/card",
            isPhishing: true,
            reason: "Банки не присылают ссылки на посторонние домены вроде .info для отмены переводов."
        },
        {
            context: "Официальный сайт для скачивания Python",
            url: "https://www.python.org/downloads/",
            isPhishing: false,
            reason: "Официальный ресурс разработчиков языка Python (python.org)."
        },
        {
            context: "Объявление: «Получите купон на 5000 ₽ в маркетплейсе»",
            url: "http://ozon-bonus-2026.top/claim",
            isPhishing: true,
            reason: "Подозрительная доменная зона .top, HTTP без шифрования и обещание лёгких денег."
        }
    ];

    let phishIdx = 0;
    let phishScore = 0;
    let phishLocked = false;

    const phishStepEl = document.getElementById("phishStep");
    const phishTotalEl = document.getElementById("phishTotal");
    const phishScoreEl = document.getElementById("phishScore");
    const phishContextEl = document.getElementById("phishContext");
    const phishUrlEl = document.getElementById("phishUrl");
    const phishLockEl = document.getElementById("phishLock");
    const phishResultEl = document.getElementById("phishResult");
    const btnMarkSafe = document.getElementById("btnMarkSafe");
    const btnMarkPhish = document.getElementById("btnMarkPhish");
    const phishNextBtn = document.getElementById("phishNextBtn");
    const phishRestartBtn = document.getElementById("phishRestartBtn");

    phishTotalEl.textContent = phishCases.length;

    function renderPhishCase() {
        phishLocked = false;
        const item = phishCases[phishIdx];
        phishStepEl.textContent = phishIdx + 1;
        phishScoreEl.textContent = phishScore;
        phishContextEl.textContent = item.context;
        phishUrlEl.textContent = item.url;
        phishLockEl.textContent = item.url.startsWith("https://") ? "🔒" : "⚠️";
        phishResultEl.classList.add("hidden");
        phishNextBtn.classList.add("hidden");
        btnMarkSafe.disabled = false;
        btnMarkPhish.disabled = false;
    }

    function answerPhish(userSaysPhish) {
        if (phishLocked) return;
        phishLocked = true;
        const item = phishCases[phishIdx];
        const isCorrect = userSaysPhish === item.isPhishing;
        if (isCorrect) phishScore++;
        phishScoreEl.textContent = phishScore;

        phishResultEl.className = `feedback-banner ${isCorrect ? "ok" : "bad"}`;
        phishResultEl.textContent = `${isCorrect ? "Верно! " : "Ошибка! "}${item.reason}`;
        btnMarkSafe.disabled = true;
        btnMarkPhish.disabled = true;

        if (phishIdx < phishCases.length - 1) {
            phishNextBtn.classList.remove("hidden");
        } else {
            phishResultEl.textContent += ` Итог тренажёра: ${phishScore} из ${phishCases.length}.`;
        }
    }

    btnMarkSafe.addEventListener("click", () => answerPhish(false));
    btnMarkPhish.addEventListener("click", () => answerPhish(true));
    phishNextBtn.addEventListener("click", () => {
        phishIdx++;
        renderPhishCase();
    });
    phishRestartBtn.addEventListener("click", () => {
        phishIdx = 0;
        phishScore = 0;
        renderPhishCase();
        showToast("Тренажёр перезапущен");
    });

    renderPhishCase();

    // =========================================================
    // 7. ПРАКТИКУМ 3: ШИФР ЦЕЗАРЯ
    // =========================================================
    const cipherInput = document.getElementById("cipherInput");
    const cipherOutput = document.getElementById("cipherOutput");
    const cipherShift = document.getElementById("cipherShift");
    const cipherShiftVal = document.getElementById("cipherShiftVal");
    const btnEncrypt = document.getElementById("btnEncrypt");
    const btnDecrypt = document.getElementById("btnDecrypt");
    const btnCopyCipher = document.getElementById("btnCopyCipher");

    function caesarTransform(text, shift) {
        const ruLower = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";
        const ruUpper = ruLower.toUpperCase();
        const enLower = "abcdefghijklmnopqrstuvwxyz";
        const enUpper = enLower.toUpperCase();

        return Array.from(text).map((ch) => {
            for (const abc of [ruLower, ruUpper, enLower, enUpper]) {
                const idx = abc.indexOf(ch);
                if (idx !== -1) {
                    const n = abc.length;
                    return abc[((idx + shift) % n + n) % n];
                }
            }
            return ch;
        }).join("");
    }

    cipherShift.addEventListener("input", () => {
        cipherShiftVal.textContent = cipherShift.value;
    });

    btnEncrypt.addEventListener("click", () => {
        if (!cipherInput.value.trim()) {
            showToast("Введите текст для шифрования");
            return;
        }
        cipherOutput.value = caesarTransform(cipherInput.value, Number(cipherShift.value));
    });

    btnDecrypt.addEventListener("click", () => {
        if (!cipherInput.value.trim()) {
            showToast("Введите текст для расшифровки");
            return;
        }
        cipherOutput.value = caesarTransform(cipherInput.value, -Number(cipherShift.value));
    });

    btnCopyCipher.addEventListener("click", () => {
        if (!cipherOutput.value) {
            showToast("Поле результата пустое");
            return;
        }
        navigator.clipboard.writeText(cipherOutput.value).then(() => showToast("Результат скопирован!"));
    });

    // =========================================================
    // 8. ИТОГОВЫЙ ТЕСТ -> POST /api/results (SQLITE)
    // =========================================================
    const quizData = [
        {
            q: "Какой пароль наиболее устойчив к взлому?",
            opts: ["1234567890", "Alex2005", "K9#mP2!vQ7$rL4x", "password_main"],
            correct: 2,
            exp: "Длина более 12 символов + разные регистры, цифры и спецсимволы."
        },
        {
            q: "Зачем нужна двухфакторная аутентификация (2FA)?",
            opts: [
                "Чтобы сайты открывались быстрее",
                "Чтобы защитить аккаунт вторым подтверждением, даже если пароль украден",
                "Чтобы не придумывать пароль",
                "Чтобы скрыть аватарку"
            ],
            correct: 1,
            exp: "Даже зная пароль, злоумышленник не войдёт без одноразового кода."
        },
        {
            q: "Вам прислали файл «классное_фото.jpg.exe». Как поступить?",
            opts: [
                "Сразу открыть — это фотография",
                "Отключить антивирус и запустить",
                "Не запускать: расширение .exe означает исполняемую программу",
                "Отправить всем друзьям"
            ],
            correct: 2,
            exp: "Двойное расширение .jpg.exe — классическая маскировка вредоносных программ."
        },
        {
            q: "Что гарантирует значок замка (HTTPS) в адресной строке?",
            opts: [
                "Сайт на 100% честный и не может быть фишинговым",
                "Трафик между браузером и сайтом зашифрован, но домен всё равно нужно проверять",
                "На компьютере нет вирусов",
                "Сайт принадлежит государству"
            ],
            correct: 1,
            exp: "SSL-сертификат для HTTPS может бесплатно получить даже мошеннический сайт."
        },
        {
            q: "Друг в мессенджере внезапно просит срочно перевести 3000 ₽ на чужую карту. Ваши действия?",
            opts: [
                "Сразу перевести, чтобы выручить",
                "Перезвонить другу голосом и убедиться, что его аккаунт не взломали",
                "Отправить фото своей банковской карты",
                "Сообщить код из SMS"
            ],
            correct: 1,
            exp: "Взлом аккаунтов друзей и рассылка просьб о деньгах — одна из самых частых схем."
        },
        {
            q: "Какой домен является настоящим в ссылке https://vk.com.bonus-prize.ru/login?",
            opts: ["vk.com", "bonus-prize.ru", "login", "https"],
            correct: 1,
            exp: "Основной домен всегда стоит непосредственно перед первым слэшем /."
        },
        {
            q: "Что НЕ рекомендуется делать при подключении к открытому Wi-Fi в кафе?",
            opts: [
                "Читать новости",
                "Смотреть расписание транспорта",
                "Вводить данные банковской карты и заходить в онлайн-банк",
                "Искать маршрут на карте"
            ],
            correct: 2,
            exp: "В открытых сетях высок риск перехвата данных и поддельных точек доступа."
        },
        {
            q: "Какую информацию безопасно указать в открытом профиле соцсети?",
            opts: [
                "Фото паспорта и домашний адрес",
                "Свои увлечения (спорт, музыка, IT) без личных данных",
                "Даты, когда вся семья уезжает в отпуск",
                "Номер карты и CVV-код"
            ],
            correct: 1,
            exp: "Личные документы, адреса и сведения о пустой квартире нельзя публиковать в открытом доступе."
        }
    ];

    const quizQuestionsEl = document.getElementById("quizQuestions");
    const quizForm = document.getElementById("quizForm");
    const quizResultBox = document.getElementById("quizResultBox");

    quizQuestionsEl.innerHTML = quizData.map((item, idx) => `
        <div class="quiz-q">
            <h3>${idx + 1}. ${escapeHtml(item.q)}</h3>
            ${item.opts.map((opt, optIdx) => `
                <label class="quiz-option">
                    <input type="radio" name="q_${idx}" value="${optIdx}" required>
                    <span>${escapeHtml(opt)}</span>
                </label>
            `).join("")}
        </div>
    `).join("");

    quizForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const studentName = document.getElementById("studentName").value.trim();
        const studentClass = document.getElementById("studentClass").value.trim();

        let score = 0;
        const reviewHtml = quizData.map((item, idx) => {
            const selected = quizForm.querySelector(`input[name="q_${idx}"]:checked`);
            const chosenIdx = selected ? Number(selected.value) : -1;
            const isOk = chosenIdx === item.correct;
            if (isOk) score++;

            return `
                <div class="answer-review ${isOk ? "ok" : "bad"}">
                    <strong>${idx + 1}. ${escapeHtml(item.q)}</strong>
                    <p>Ваш ответ: <strong>${chosenIdx >= 0 ? escapeHtml(item.opts[chosenIdx]) : "Нет ответа"}</strong></p>
                    ${!isOk ? `<p>Правильно: <strong>${escapeHtml(item.opts[item.correct])}</strong></p>` : ""}
                    <p class="muted">${escapeHtml(item.exp)}</p>
                </div>
            `;
        }).join("");

        const total = quizData.length;
        const percent = Math.round((score / total) * 100);
        let verdict = "Нужно повторить теорию";
        if (percent >= 85) verdict = "Отличный уровень цифровой защиты!";
        else if (percent >= 60) verdict = "Хороший результат, но есть пара нюансов.";

        try {
            await fetch("/api/results", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    student_name: studentName,
                    student_class: studentClass,
                    score,
                    total,
                    percent
                })
            });
            showToast("Результат сохранён в базу данных SQLite!");
        } catch (err) {
            console.error("Ошибка сохранения результата:", err);
        }

        quizForm.classList.add("hidden");
        quizResultBox.classList.remove("hidden");
        quizResultBox.innerHTML = `
            <div class="result-summary">
                <div>
                    <h2>${verdict}</h2>
                    <p class="muted">Ученик: <strong>${escapeHtml(studentName)}</strong> (${escapeHtml(studentClass)}) — ${score} из ${total}</p>
                </div>
                <div class="score-circle">${percent}%</div>
            </div>
            ${reviewHtml}
            <div class="btn-row" style="margin-top: 18px;">
                <button class="btn btn-primary" id="retakeQuizBtn" type="button">Пройти тест ещё раз</button>
                <button class="btn btn-glass" type="button" data-nav="admin">Посмотреть в журнале →</button>
            </div>
        `;

        document.getElementById("retakeQuizBtn").addEventListener("click", () => {
            quizForm.reset();
            quizResultBox.classList.add("hidden");
            quizForm.classList.remove("hidden");
            window.scrollTo({ top: 0, behavior: "smooth" });
        });

        window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // =========================================================
    // 9. ОБРАТНАЯ СВЯЗЬ -> POST /api/feedback (SQLITE)
    // =========================================================
    const feedbackForm = document.getElementById("feedbackForm");

    feedbackForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
            name: document.getElementById("fbName").value.trim(),
            email: document.getElementById("fbEmail").value.trim(),
            topic: document.getElementById("fbTopic").value,
            message: document.getElementById("fbMessage").value.trim()
        };

        try {
            const response = await fetch("/api/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if (response.ok) {
                feedbackForm.reset();
                showToast("Сообщение сохранено в SQLite!");
            }
        } catch (err) {
            console.error("Ошибка отправки сообщения:", err);
            showToast("Не удалось отправить сообщение на сервер");
        }
    });

    // =========================================================
    // 10. ЖУРНАЛ ПРЕПОДАВАТЕЛЯ (SQLITE) + CSV
    // =========================================================
    const resultsTableBody = document.getElementById("resultsTableBody");
    const feedbackTableBody = document.getElementById("feedbackTableBody");
    const statTotalTests = document.getElementById("statTotalTests");
    const statAvgScore = document.getElementById("statAvgScore");
    const statTotalFeedback = document.getElementById("statTotalFeedback");

    let cachedResults = [];
    let cachedFeedback = [];

    async function loadAdminData() {
        try {
            const [resResults, resFeedback] = await Promise.all([
                fetch("/api/results"),
                fetch("/api/feedback")
            ]);
            cachedResults = await resResults.json();
            cachedFeedback = await resFeedback.json();

            statTotalTests.textContent = cachedResults.length;
            statTotalFeedback.textContent = cachedFeedback.length;
            const avg = cachedResults.length
                ? Math.round(cachedResults.reduce((s, r) => s + r.percent, 0) / cachedResults.length)
                : 0;
            statAvgScore.textContent = `${avg}%`;

            resultsTableBody.innerHTML = cachedResults.length
                ? cachedResults.map((r) => `
                    <tr>
                        <td>${r.id}</td>
                        <td><strong>${escapeHtml(r.student_name)}</strong></td>
                        <td>${escapeHtml(r.student_class)}</td>
                        <td>${r.score} / ${r.total}</td>
                        <td>${r.percent}%</td>
                        <td class="muted">${escapeHtml(r.created_at)}</td>
                    </tr>
                `).join("")
                : `<tr><td colspan="6" class="muted">Результатов пока нет.</td></tr>`;

            feedbackTableBody.innerHTML = cachedFeedback.length
                ? cachedFeedback.map((m) => `
                    <tr>
                        <td>${m.id}</td>
                        <td><strong>${escapeHtml(m.name)}</strong>${m.email ? `<br><small class="muted">${escapeHtml(m.email)}</small>` : ""}</td>
                        <td>${escapeHtml(m.topic)}</td>
                        <td>${escapeHtml(m.message)}</td>
                        <td class="muted">${escapeHtml(m.created_at)}</td>
                    </tr>
                `).join("")
                : `<tr><td colspan="5" class="muted">Сообщений пока нет.</td></tr>`;
        } catch (err) {
            console.error("Ошибка загрузки журнала:", err);
        }
    }

    function downloadCSV(filename, headers, rows) {
        const escapeCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
        const lines = [headers.map(escapeCell).join(";")];
        rows.forEach((row) => lines.push(row.map(escapeCell).join(";")));
        const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(`Файл ${filename} скачан`);
    }

    document.getElementById("exportResultsBtn").addEventListener("click", () => {
        downloadCSV(
            "cybershield_results.csv",
            ["ID", "Ученик", "Класс", "Баллы", "Максимум", "Процент", "Дата"],
            cachedResults.map((r) => [r.id, r.student_name, r.student_class, r.score, r.total, `${r.percent}%`, r.created_at])
        );
    });

    document.getElementById("exportFeedbackBtn").addEventListener("click", () => {
        downloadCSV(
            "cybershield_feedback.csv",
            ["ID", "Имя", "Email", "Тема", "Сообщение", "Дата"],
            cachedFeedback.map((m) => [m.id, m.name, m.email, m.topic, m.message, m.created_at])
        );
    });

    document.getElementById("clearStorageBtn").addEventListener("click", async () => {
        if (!confirm("Очистить все результаты тестов и сообщения из базы данных SQLite?")) return;
        await Promise.all([
            fetch("/api/results", { method: "DELETE" }),
            fetch("/api/feedback", { method: "DELETE" })
        ]);
        loadAdminData();
        showToast("Журнал в SQLite очищен");
    });

    loadAdminData();
});
