// Генератор паролей с push-уведомлениями

let deferredPrompt = null;

// DOM элементы
const passwordInput = document.getElementById('password');
const generateBtn = document.getElementById('generateBtn');
const copyBtn = document.getElementById('copyBtn');
const lengthSlider = document.getElementById('lengthSlider');
const lengthValue = document.getElementById('lengthValue');
const charsetBtns = document.querySelectorAll('.charset-btn');
const strengthFill = document.getElementById('strengthFill');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const notifyBtn = document.getElementById('notifyBtn');
const notifyStatus = document.getElementById('notifyStatus');
const installBlock = document.getElementById('installBlock');
const installBtn = document.getElementById('installBtn');

// Настройки
let settings = {
    length: 12,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true
};

// Наборы символов
const charsets = {
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    numbers: '0123456789',
    symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?'
};

// История
let history = loadHistory();

// ========== ИНИЦИАЛИЗАЦИЯ ==========
function init() {
    // Слайдер длины
    lengthSlider.addEventListener('input', () => {
        settings.length = parseInt(lengthSlider.value);
        lengthValue.textContent = settings.length;
    });
    
    // Кнопки выбора символов
    charsetBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const charset = btn.dataset.charset;
            settings[charset] = !settings[charset];
            btn.classList.toggle('active');
        });
    });
    
    // Генерация пароля
    generateBtn.addEventListener('click', generatePassword);
    
    // Копирование
    copyBtn.addEventListener('click', copyToClipboard);
    
    // Очистка истории
    clearHistoryBtn.addEventListener('click', () => {
        if (confirm('Очистить историю?')) {
            history = [];
            saveHistory();
            displayHistory();
            showToast('История очищена');
        }
    });
    
    // Уведомления
    notifyBtn.addEventListener('click', requestNotificationPermission);
    
    // Установка PWA
    setupPWA();
    
    // Проверка уведомлений
    checkNotificationSupport();
    
    // Отображение истории
    displayHistory();
    
    // Генерируем первый пароль
    setTimeout(() => generatePassword(), 100);
}

// ========== ГЕНЕРАЦИЯ ПАРОЛЯ ==========
function getAvailableCharset() {
    let chars = '';
    if (settings.uppercase) chars += charsets.uppercase;
    if (settings.lowercase) chars += charsets.lowercase;
    if (settings.numbers) chars += charsets.numbers;
    if (settings.symbols) chars += charsets.symbols;
    return chars;
}

function calculateStrength(password) {
    let score = 0;
    if (password.length >= 12) score += 25;
    if (password.length >= 16) score += 20;
    if (/[A-Z]/.test(password)) score += 15;
    if (/[a-z]/.test(password)) score += 15;
    if (/[0-9]/.test(password)) score += 13;
    if (/[^A-Za-z0-9]/.test(password)) score += 12;
    
    let color;
    if (score >= 70) color = '#27ae60';
    else if (score >= 40) color = '#f39c12';
    else color = '#e74c3c';
    
    return { score, color };
}

function generatePassword() {
    const charset = getAvailableCharset();
    
    if (charset.length === 0) {
        showToast('Выберите хотя бы один тип символов!', 'error');
        return;
    }
    
    let password = '';
    const length = settings.length;
    
    // Добавляем по одному символу из каждого выбранного типа
    if (settings.uppercase) password += charsets.uppercase[Math.floor(Math.random() * charsets.uppercase.length)];
    if (settings.lowercase) password += charsets.lowercase[Math.floor(Math.random() * charsets.lowercase.length)];
    if (settings.numbers) password += charsets.numbers[Math.floor(Math.random() * charsets.numbers.length)];
    if (settings.symbols) password += charsets.symbols[Math.floor(Math.random() * charsets.symbols.length)];
    
    // Добиваем остальные символы
    for (let i = password.length; i < length; i++) {
        password += charset[Math.floor(Math.random() * charset.length)];
    }
    
    // Перемешиваем
    password = password.split('').sort(() => Math.random() - 0.5).join('');
    
    // Отображаем
    passwordInput.value = password;
    
    // Индикатор сложности
    const { score, color } = calculateStrength(password);
    strengthFill.style.width = score + '%';
    strengthFill.style.backgroundColor = color;
    
    // Сохраняем в историю
    addToHistory(password);
    
    // ОТПРАВЛЯЕМ УВЕДОМЛЕНИЕ
    sendPushNotification(password);
    
    // Анимация
    passwordInput.style.transform = 'scale(0.98)';
    setTimeout(() => { passwordInput.style.transform = ''; }, 150);
}

// ========== ИСТОРИЯ ==========
function addToHistory(password) {
    history.unshift({
        password: password,
        time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    });
    if (history.length > 15) history = history.slice(0, 15);
    saveHistory();
    displayHistory();
}

function displayHistory() {
    if (history.length === 0) {
        historyList.innerHTML = '<div class="empty-history">Нет сгенерированных паролей</div>';
        return;
    }
    
    historyList.innerHTML = history.map(item => `
        <div class="history-item" onclick="copyHistoryPassword('${escapeHtml(item.password)}')">
            <span class="history-pass">${escapeHtml(item.password)}</span>
            <span class="history-time">${item.time}</span>
        </div>
    `).join('');
}

function copyHistoryPassword(password) {
    navigator.clipboard.writeText(password);
    showToast('Пароль скопирован!', 'success');
}

function saveHistory() {
    localStorage.setItem('password_history', JSON.stringify(history));
}

function loadHistory() {
    const saved = localStorage.getItem('password_history');
    return saved ? JSON.parse(saved) : [];
}

// ========== КОПИРОВАНИЕ ==========
async function copyToClipboard() {
    const password = passwordInput.value;
    if (!password) {
        showToast('Нет пароля для копирования', 'error');
        return;
    }
    
    try {
        await navigator.clipboard.writeText(password);
        showToast('✅ Пароль скопирован!', 'success');
        copyBtn.style.transform = 'scale(0.9)';
        setTimeout(() => { copyBtn.style.transform = ''; }, 200);
    } catch {
        showToast('❌ Ошибка копирования', 'error');
    }
}

// ========== УВЕДОМЛЕНИЯ ==========
function checkNotificationSupport() {
    if (!('Notification' in window)) {
        notifyStatus.innerHTML = '❌ Ваш браузер не поддерживает уведомления';
        notifyBtn.disabled = true;
        return;
    }
    
    if (Notification.permission === 'granted') {
        notifyStatus.innerHTML = '✅ Уведомления включены! Уведомления будут приходить в шторку';
        notifyBtn.style.display = 'none';
    } else if (Notification.permission === 'denied') {
        notifyStatus.innerHTML = '❌ Уведомления заблокированы. Разрешите в настройках браузера';
        notifyBtn.textContent = '🔔 Разрешить в настройках';
    } else {
        notifyStatus.innerHTML = '🔔 Нажмите кнопку, чтобы включить уведомления';
        notifyBtn.style.display = 'block';
    }
}

async function requestNotificationPermission() {
    if (Notification.permission === 'denied') {
        alert('Пожалуйста, разрешите уведомления в настройках браузера');
        return;
    }
    
    const permission = await Notification.requestPermission();
    
    if (permission === 'granted') {
        notifyStatus.innerHTML = '✅ Уведомления включены!';
        notifyBtn.style.display = 'none';
        showToast('Уведомления включены! 🎉', 'success');
        
        // Тестовое уведомление
        setTimeout(() => {
            new Notification('🔔 Готово!', {
                body: 'Уведомления успешно включены. Теперь при генерации пароля будут приходить уведомления в шторку!',
                icon: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"%3E%3Crect width="100" height="100" fill="%231a1a2e"/%3E%3Ctext x="50" y="67" font-size="50" text-anchor="middle" fill="white"%3E🔐%3C/text%3E%3C/svg%3E'
            });
        }, 500);
    } else {
        notifyStatus.innerHTML = '❌ Уведомления не разрешены';
    }
}

function sendPushNotification(password) {
    // Проверяем разрешение
    if (Notification.permission !== 'granted') {
        console.log('Уведомления не разрешены');
        return;
    }
    
    // Проверяем, установлено ли приложение
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    
    if (!isStandalone) {
        console.log('Приложение не установлено, уведомления могут не работать');
        // Показываем подсказку об установке
        if (installBlock.style.display !== 'block') {
            installBlock.style.display = 'block';
        }
    }
    
    // Создаём уведомление
    const notification = new Notification('🔐 Новый пароль!', {
        body: `${password}\n👆 Нажмите, чтобы скопировать`,
        icon: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"%3E%3Crect width="100" height="100" fill="%231a1a2e"/%3E%3Ctext x="50" y="67" font-size="50" text-anchor="middle" fill="white"%3E🔐%3C/text%3E%3C/svg%3E',
        vibrate: [200, 100, 200],
        silent: false,
        data: { password: password }
    });
    
    // При клике на уведомление копируем пароль
    notification.onclick = () => {
        window.focus();
        navigator.clipboard.writeText(password);
        showToast('Пароль скопирован из уведомления!', 'success');
        notification.close();
    };
    
    // Закрываем через 7 секунд
    setTimeout(() => notification.close(), 7000);
    
    console.log('Уведомление отправлено:', password);
}

// ========== PWA УСТАНОВКА ==========
function setupPWA() {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        installBlock.style.display = 'block';
    });
    
    if (installBtn) {
        installBtn.addEventListener('click', async () => {
            if (deferredPrompt) {
                deferredPrompt.prompt();
                const { outcome } = await deferredPrompt.userChoice;
                if (outcome === 'accepted') {
                    installBlock.style.display = 'none';
                    showToast('Приложение установлено! Перезапустите его для уведомлений', 'success');
                }
                deferredPrompt = null;
            }
        });
    }
}

// ========== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ==========
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        bottom: 30px;
        left: 20px;
        right: 20px;
        background: ${type === 'error' ? '#e74c3c' : type === 'success' ? '#27ae60' : '#1a1a2e'};
        color: white;
        padding: 12px 20px;
        border-radius: 60px;
        text-align: center;
        z-index: 10000;
        animation: fadeInUp 0.3s ease;
        font-weight: 500;
    `;
    
    // Добавляем анимацию если её нет
    if (!document.querySelector('#toast-style')) {
        const style = document.createElement('style');
        style.id = 'toast-style';
        style.textContent = `
            @keyframes fadeInUp {
                from { opacity: 0; transform: translateY(20px); }
                to { opacity: 1; transform: translateY(0); }
            }
        `;
        document.head.appendChild(style);
    }
    
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Регистрация Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(reg => console.log('SW зарегистрирован:', reg))
            .catch(err => console.log('SW ошибка:', err));
    });
}

// Запуск
init();