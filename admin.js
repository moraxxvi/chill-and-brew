// ===== Демо-админка Chill & Brew =====
// Всё хранится в localStorage этого браузера (ключи — в menu-data.js).
// PIN — просто имитация входа: в настоящей версии нужен сервер и пароль.

const DEMO_PIN = '1234';
const SESSION_KEY = 'cb_admin_in'; // пока вкладка открыта — не спрашиваем PIN снова

const STATUSES = [
  { id: 'new',     title: 'Новый' },
  { id: 'cooking', title: 'Готовится' },
  { id: 'ready',   title: 'Готов' },
  { id: 'done',    title: 'Выдан' }
];

const CATS = { classic: 'Классика', signature: 'Авторский', matcha: 'Матча', desserts: 'Десерты' };

// Текст от посетителя (имя, комментарий) вставляем безопасно, без HTML
function esc(text) {
  return String(text).replace(/[&<>"']/g, function (ch) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
  });
}

function saveSettings(s) { saveJSON(KEYS.settings, s); }

function loadOrders() {
  const list = loadJSON(KEYS.orders, []);
  if (!Array.isArray(list)) return [];
  // пропускаем битые записи, чтобы одна ошибка не ломала весь список
  return list.filter(function (o) {
    return o && Array.isArray(o.items) && typeof o.createdAt === 'number' && typeof o.total === 'number';
  });
}

// ===== Вход =====
const loginBox = document.getElementById('login');
const app = document.getElementById('app');
const pinInput = document.getElementById('pin');
const pinError = document.getElementById('pin-error');

function showApp() {
  loginBox.hidden = true;
  app.hidden = false;
  renderAll();
}

document.getElementById('login-form').addEventListener('submit', function (e) {
  e.preventDefault();
  if (pinInput.value === DEMO_PIN) {
    sessionStorage.setItem(SESSION_KEY, '1');
    pinError.textContent = '';
    pinInput.value = '';
    showApp();
  } else {
    pinError.textContent = 'Неверный PIN. В демо он 1234.';
    pinInput.select();
  }
});

document.getElementById('logout').addEventListener('click', function () {
  sessionStorage.removeItem(SESSION_KEY);
  app.hidden = true;
  loginBox.hidden = false;
  pinInput.focus();
});

// ===== Вкладки =====
const aTabs = document.querySelectorAll('.a-tab');

aTabs.forEach(function (tab) {
  tab.addEventListener('click', function () {
    aTabs.forEach(function (t) {
      const on = t === tab;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on);
      document.getElementById('tab-' + t.dataset.tab).hidden = !on;
    });
  });
});

// ===== Заказы =====
const ordersList = document.getElementById('orders-list');
const ordersEmpty = document.getElementById('orders-empty');
const ordersClear = document.getElementById('orders-clear');
const badgeNew = document.getElementById('badge-new');

// дата «2026-12-18» по Алматы — чтобы «сегодня» считалось по времени кофейни
function almatyDay(ms) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty' }).format(new Date(ms));
}

function readyAt(o) { return o.createdAt + o.pickup * 60000; }

// «осталось 12:34» или «время вышло 3 мин назад»
function timerText(o) {
  if (o.status === 'done') return 'Выдан';
  const left = Math.round((readyAt(o) - Date.now()) / 1000);
  if (left > 0) {
    const m = Math.floor(left / 60), s = left % 60;
    return 'осталось ' + m + ':' + (s < 10 ? '0' : '') + s;
  }
  return 'время вышло ' + Math.floor(-left / 60) + ' мин назад';
}

function renderOrders() {
  const orders = loadOrders().slice().sort(function (a, b) { return b.createdAt - a.createdAt; });

  // счётчики за сегодня
  const today = almatyDay(Date.now());
  let count = 0, sum = 0, fresh = 0;
  orders.forEach(function (o) {
    if (almatyDay(o.createdAt) === today) { count++; sum += o.total; }
    if (o.status === 'new') fresh++;
  });
  document.getElementById('stat-count').textContent = count;
  document.getElementById('stat-sum').textContent = formatPrice(sum);
  badgeNew.textContent = fresh;
  badgeNew.hidden = fresh === 0;

  ordersEmpty.hidden = orders.length > 0;
  ordersClear.hidden = orders.length === 0;

  ordersList.innerHTML = orders.map(function (o) {
    const itemsHtml = o.items.map(function (it) {
      return '<li><span>' + esc(it.title) + ' × ' + it.qty + '</span><span>' + formatPrice(it.price * it.qty) + '</span></li>';
    }).join('');

    const meta = [];
    if (o.milk) meta.push('Молоко: ' + esc(o.milk.toLowerCase()));
    if (o.comment) meta.push('Комментарий: ' + esc(o.comment));

    const statusHtml = STATUSES.map(function (s) {
      const on = s.id === o.status;
      return '<button class="chip' + (on ? ' active' : '') + '" type="button" aria-pressed="' + on + '" data-order="' + esc(o.id) + '" data-status="' + s.id + '">' + s.title + '</button>';
    }).join('');

    return '<article class="order s-' + esc(o.status) + '">' +
      '<div class="order-top">' +
        '<b>№ ' + o.no + ' · ' + (o.name ? esc(o.name) : 'Без имени') + '</b>' +
        '<span>' + almatyTime(new Date(o.createdAt)) + '</span>' +
      '</div>' +
      '<ul class="order-items">' + itemsHtml + '</ul>' +
      (meta.length ? '<p class="order-meta">' + meta.join('<br>') + '</p>' : '') +
      '<div class="order-sum"><span>Итого</span><b>' + formatPrice(o.total) + '</b></div>' +
      '<p class="order-pickup">Заберёт через ' + o.pickup + ' мин — к ' + almatyTime(new Date(readyAt(o))) +
        ' · <span class="order-timer" data-id="' + esc(o.id) + '">' + timerText(o) + '</span></p>' +
      '<div class="chips order-status" role="group" aria-label="Статус заказа">' + statusHtml + '</div>' +
    '</article>';
  }).join('');
}

// смена статуса заказа
ordersList.addEventListener('click', function (e) {
  const btn = e.target.closest('[data-status]');
  if (!btn) return;
  const orders = loadOrders();
  orders.forEach(function (o) {
    if (o.id === btn.dataset.order) o.status = btn.dataset.status;
  });
  saveJSON(KEYS.orders, orders);
  renderOrders();
});

ordersClear.addEventListener('click', function () {
  if (!confirm('Удалить все демо-заказы из этого браузера?')) return;
  saveJSON(KEYS.orders, []);
  renderOrders();
});

// обратный отсчёт обновляем раз в секунду, не перерисовывая весь список
setInterval(function () {
  if (app.hidden) return;
  const orders = loadOrders();
  document.querySelectorAll('.order-timer').forEach(function (el) {
    const o = orders.find(function (x) { return x.id === el.dataset.id; });
    if (o) el.textContent = timerText(o);
  });
}, 1000);

// ===== Меню: наличие и цены =====
const menuList = document.getElementById('menu-list');

function renderMenu() {
  const s = getSettings();
  menuList.innerHTML = MENU.map(function (m) {
    const on = inStock(m, s);
    const price = priceOf(m, s);
    return '<li class="a-item' + (on ? '' : ' out') + '" data-id="' + m.id + '">' +
      '<img src="' + m.img + '" alt="" width="640" height="640" loading="lazy" decoding="async">' +
      '<div class="a-item-info">' +
        '<b>' + m.title + '</b>' +
        '<span>' + CATS[m.cat] + '</span>' +
        '<span class="a-base"' + (price === m.price ? ' hidden' : '') + '>исходная: ' + formatPrice(m.price) + '</span>' +
      '</div>' +
      '<label class="a-price"><span class="visually-hidden">Цена: ' + m.title + '</span>' +
        '<input class="field" type="number" inputmode="numeric" min="1" step="10" value="' + price + '" data-price="' + m.id + '"><i>₸</i></label>' +
      '<label class="switch">' +
        '<input type="checkbox" data-stock="' + m.id + '"' + (on ? ' checked' : '') + '>' +
        '<span class="switch-ui" aria-hidden="true"></span>' +
        '<span class="switch-text">' + (on ? 'В наличии' : 'Закончилось') + '</span>' +
      '</label>' +
    '</li>';
  }).join('');
}

// переключатель «В наличии / Закончилось» — сохраняем сразу
menuList.addEventListener('change', function (e) {
  const id = e.target.dataset.stock;
  if (!id) return;
  const s = getSettings();
  if (e.target.checked) delete s.stock[id];
  else s.stock[id] = false;
  saveSettings(s);
  const row = e.target.closest('.a-item');
  row.classList.toggle('out', !e.target.checked);
  row.querySelector('.switch-text').textContent = e.target.checked ? 'В наличии' : 'Закончилось';
});

// цена — сохраняем на каждый ввод, но только целое число больше нуля
menuList.addEventListener('input', function (e) {
  const id = e.target.dataset.price;
  if (!id) return;
  const m = findItem(id);
  const value = Number(e.target.value);
  const ok = e.target.value !== '' && Number.isInteger(value) && value > 0;
  e.target.classList.toggle('invalid', !ok);
  if (!ok) return; // пустое или кривое значение не сохраняем

  const s = getSettings();
  if (value === m.price) delete s.prices[id]; // вернули исходную — убираем замену
  else s.prices[id] = value;
  saveSettings(s);
  e.target.closest('.a-item').querySelector('.a-base').hidden = value === m.price;
});

// ушли из поля с некорректной ценой — показываем действующую цену
menuList.addEventListener('focusout', function (e) {
  const id = e.target.dataset.price;
  if (!id || !e.target.classList.contains('invalid')) return;
  e.target.value = priceOf(findItem(id), getSettings());
  e.target.classList.remove('invalid');
});

document.getElementById('menu-reset').addEventListener('click', function () {
  if (!confirm('Вернуть исходные цены и пометить все позиции «В наличии»?')) return;
  const s = getSettings();
  s.prices = {};
  s.stock = {};
  saveSettings(s);
  renderMenu();
});

// ===== Настройки =====
const openChips = document.querySelectorAll('#open-switch .chip');
const promoOn = document.getElementById('promo-on');
const promoText = document.getElementById('promo-text');

function renderSettings() {
  const s = getSettings();
  openChips.forEach(function (c) {
    const on = String(s.closed) === c.dataset.closed;
    c.classList.toggle('active', on);
    c.setAttribute('aria-pressed', on);
  });
  promoOn.checked = s.promoOn;
  if (document.activeElement !== promoText) promoText.value = s.promoText;
}

openChips.forEach(function (chip) {
  chip.addEventListener('click', function () {
    const s = getSettings();
    s.closed = chip.dataset.closed === 'true';
    saveSettings(s);
    renderSettings();
  });
});

promoOn.addEventListener('change', function () {
  const s = getSettings();
  s.promoOn = promoOn.checked;
  saveSettings(s);
});

promoText.addEventListener('input', function () {
  const s = getSettings();
  s.promoText = promoText.value;
  saveSettings(s);
});

function renderAll() {
  renderOrders();
  renderMenu();
  renderSettings();
}

// новые заказы с сайта (из соседней вкладки) появляются сами
window.addEventListener('storage', function (e) {
  if (app.hidden) return;
  if (e.key === KEYS.orders || e.key === null) renderOrders();
  if (e.key === KEYS.settings || e.key === null) { renderMenu(); renderSettings(); }
});

// уже входили в этой вкладке — сразу открываем админку
if (sessionStorage.getItem(SESSION_KEY) === '1') showApp();
