// ===== Меню строится из массива MENU (он в menu-data.js) =====
// Так админка может менять цены и наличие, а разметка карточек остаётся прежней.
const itemsBox = document.getElementById('menu-items');
const tabs = document.querySelectorAll('.tab');
let currentCat = 'classic';

MENU.forEach(function (m) {
  const card = document.createElement('article');
  card.className = 'item';
  card.dataset.cat = m.cat;
  card.dataset.id = m.id;
  card.innerHTML =
    '<img src="' + m.img + '" alt="' + m.alt + '" width="640" height="640" loading="lazy" decoding="async">' +
    '<span class="soldout-tag">Закончилось</span>' +
    '<h3>' + m.title + '</h3>' +
    '<p>' + m.desc + '</p>' +
    '<div class="item-foot">' +
      '<span class="price"></span>' +
      // счётчик «− N +»: минус и число видны, только когда позиция уже в корзине
      '<div class="stepper">' +
        '<button class="minus" type="button" aria-label="Убрать одну: ' + m.title + '">−</button>' +
        '<span class="count" aria-live="polite">0</span>' +
        '<button class="add" type="button" aria-label="Добавить: ' + m.title + '">+</button>' +
      '</div>' +
    '</div>';
  itemsBox.appendChild(card);
});

const items = document.querySelectorAll('.item');

// Вкладки меню: по клику показываем только позиции нужной категории.
function showCat(cat) {
  currentCat = cat;
  tabs.forEach(function (t) {
    t.classList.toggle('active', t.dataset.cat === cat);
    t.setAttribute('aria-selected', t.dataset.cat === cat);
  });

  // карточка видна, только если её категория совпадает
  let n = 0;
  items.forEach(function (item) {
    item.hidden = item.dataset.cat !== cat;
    // видимые карточки выезжают по очереди, с задержкой 70 мс друг за другом
    if (!item.hidden) item.style.animationDelay = (n++ * 70) + 'ms';
  });
}

tabs.forEach(function (tab) {
  tab.addEventListener('click', function () { showCat(tab.dataset.cat); });
});

showCat(currentCat);

// ===== Корзина =====
// Хранится в localStorage, чтобы не пропадала при перезагрузке.
const MAX_QTY = 20; // больше 20 одинаковых — скорее опечатка

function loadCart() {
  const c = loadJSON(KEYS.cart, {}) || {};
  const clean = { items: {}, milk: MILKS[0], pickup: PICKUP_MINUTES[0], name: '', comment: '' };
  // берём только знакомые позиции и нормальные количества
  if (c.items && typeof c.items === 'object') {
    Object.keys(c.items).forEach(function (id) {
      const q = c.items[id];
      if (findItem(id) && Number.isInteger(q) && q > 0) clean.items[id] = Math.min(q, MAX_QTY);
    });
  }
  if (MILKS.indexOf(c.milk) !== -1) clean.milk = c.milk;
  if (PICKUP_MINUTES.indexOf(c.pickup) !== -1) clean.pickup = c.pickup;
  if (typeof c.name === 'string') clean.name = c.name;
  if (typeof c.comment === 'string') clean.comment = c.comment;
  return clean;
}

let cart = loadCart();

function saveCart() { saveJSON(KEYS.cart, cart); }

function setQty(id, qty) {
  qty = Math.max(0, Math.min(MAX_QTY, qty));
  if (qty === 0) delete cart.items[id];
  else cart.items[id] = qty;
  saveCart();
  render();
}

// Собираем всё, что нужно для отрисовки и отправки, в одном месте
function getState() {
  const settings = getSettings();
  const lines = [];
  let count = 0, total = 0, hasSoldOut = false, hasDrinks = false;

  MENU.forEach(function (m) {
    const qty = cart.items[m.id];
    if (!qty) return;
    const price = priceOf(m, settings);
    const available = inStock(m, settings);
    lines.push({ item: m, qty: qty, price: price, available: available });
    count += qty;
    // позиции из стоп-листа в сумму не идут — их нужно убрать из заказа
    if (available) total += price * qty;
    else hasSoldOut = true;
    if (m.cat !== 'desserts') hasDrinks = true;
  });

  return {
    settings: settings,
    lines: lines,
    count: count,
    total: total,
    hasSoldOut: hasSoldOut,
    hasDrinks: hasDrinks,
    canSend: lines.length > 0 && !hasSoldOut && !settings.closed
  };
}

// Текст сообщения в WhatsApp — так его увидит бариста
function buildMessage(st) {
  const ready = new Date(Date.now() + cart.pickup * 60000);
  const rows = ['Здравствуйте! Предзаказ навынос — Chill & Brew', ''];
  st.lines.forEach(function (l) {
    rows.push('• ' + l.item.title + ' × ' + l.qty + ' — ' + formatPrice(l.price * l.qty));
  });
  rows.push('', 'Итого: ' + formatPrice(st.total));
  if (st.hasDrinks) rows.push('Молоко: ' + cart.milk.toLowerCase());
  rows.push('Заберу через: ' + cart.pickup + ' мин (к ' + almatyTime(ready) + ')');
  if (cart.name.trim()) rows.push('Имя: ' + cart.name.trim());
  if (cart.comment.trim()) rows.push('Комментарий: ' + cart.comment.trim());
  return rows.join('\n');
}

const cartBar = document.getElementById('cart-bar');
const cartBarText = document.getElementById('cart-bar-text');
const sheet = document.getElementById('cart');
const backdrop = document.getElementById('cart-backdrop');
const cartList = document.getElementById('cart-list');
const cartEmpty = document.getElementById('cart-empty');
const cartClosed = document.getElementById('cart-closed');
const cartTotal = document.getElementById('cart-total');
const cartHint = document.getElementById('cart-hint');
const sendBtn = document.getElementById('send-order');
const nameInput = document.getElementById('order-name');
const commentInput = document.getElementById('order-comment');
const milkChips = document.querySelectorAll('[data-milk-group] .chip');
const pickupChips = document.querySelectorAll('#pickup .chip');
const promo = document.getElementById('promo');
const promoText = document.getElementById('promo-text');

function render() {
  const st = getState();

  // карточки меню: цена, стоп-лист, счётчик
  items.forEach(function (card) {
    const m = findItem(card.dataset.id);
    const qty = cart.items[m.id] || 0;
    const available = inStock(m, st.settings);
    card.querySelector('.price').textContent = formatPrice(priceOf(m, st.settings));
    card.querySelector('.count').textContent = qty;
    card.classList.toggle('in-cart', qty > 0);
    card.classList.toggle('soldout', !available);
    card.querySelector('.add').disabled = !available || qty >= MAX_QTY;
  });

  // плашка корзины внизу
  const showBar = st.count > 0 && !sheet.classList.contains('open');
  cartBar.classList.toggle('show', showBar);
  cartBar.tabIndex = showBar ? 0 : -1;
  cartBar.setAttribute('aria-hidden', !showBar);
  document.body.classList.toggle('has-cart', st.count > 0); // футеру нужен запас снизу под плашку
  cartBarText.textContent = st.count + ' ' + plural(st.count, 'позиция', 'позиции', 'позиций') + ' · ' + formatPrice(st.total);

  // список в шторке; запоминаем кнопку в фокусе, чтобы вернуть его после перерисовки
  const focused = document.activeElement && cartList.contains(document.activeElement)
    ? { id: document.activeElement.dataset.id, act: document.activeElement.dataset.act } : null;

  cartList.innerHTML = '';
  st.lines.forEach(function (l) {
    const li = document.createElement('li');
    li.className = 'cart-row' + (l.available ? '' : ' is-out');
    li.innerHTML =
      '<div class="cart-row-info">' +
        '<b>' + l.item.title + '</b>' +
        '<span>' + (l.available ? formatPrice(l.price) + ' × ' + l.qty + ' = ' + formatPrice(l.price * l.qty) : 'Закончилось — уберите из заказа') + '</span>' +
        '<button class="cart-remove" type="button" data-act="remove" data-id="' + l.item.id + '">убрать</button>' +
      '</div>' +
      '<div class="stepper">' +
        '<button class="minus" type="button" data-act="minus" data-id="' + l.item.id + '" aria-label="Убрать одну: ' + l.item.title + '">−</button>' +
        '<span class="count">' + l.qty + '</span>' +
        '<button class="add" type="button" data-act="plus" data-id="' + l.item.id + '" aria-label="Добавить: ' + l.item.title + '"' +
          (l.available && l.qty < MAX_QTY ? '' : ' disabled') + '>+</button>' +
      '</div>';
    cartList.appendChild(li);
  });
  if (focused) {
    const again = cartList.querySelector('[data-act="' + focused.act + '"][data-id="' + focused.id + '"]');
    (again && !again.disabled ? again : document.getElementById('cart-close')).focus();
  }
  cartEmpty.hidden = st.lines.length > 0;

  // молоко и время
  milkChips.forEach(function (c) {
    const on = c.dataset.milk === cart.milk;
    c.classList.toggle('active', on);
    c.setAttribute('aria-pressed', on);
  });
  pickupChips.forEach(function (c) {
    const on = Number(c.dataset.min) === cart.pickup;
    c.classList.toggle('active', on);
    c.setAttribute('aria-pressed', on);
  });

  cartTotal.textContent = formatPrice(st.total);
  cartClosed.hidden = !st.settings.closed;

  // подсказка, почему нельзя отправить
  let hint = '';
  if (!st.settings.closed && st.hasSoldOut) hint = 'Уберите позиции, которых нет в наличии.';
  cartHint.textContent = hint;
  cartHint.hidden = !hint;

  // кнопка отправки: ссылка на WhatsApp с готовым текстом
  sendBtn.setAttribute('aria-disabled', !st.canSend);
  sendBtn.classList.toggle('disabled', !st.canSend);
  sendBtn.href = st.canSend
    ? 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(buildMessage(st))
    : '#';

  // акция дня из админки
  const promoOn = st.settings.promoOn && st.settings.promoText.trim() !== '';
  promo.hidden = !promoOn;
  promoText.textContent = promoOn ? st.settings.promoText.trim() : '';

  updateStatus();
}

// клики по «+» и «−» на карточках
itemsBox.addEventListener('click', function (e) {
  const btn = e.target.closest('.add, .minus');
  if (!btn || btn.disabled) return;
  const id = btn.closest('.item').dataset.id;
  const qty = cart.items[id] || 0;
  setQty(id, btn.classList.contains('add') ? qty + 1 : qty - 1);
});

// клики внутри списка в шторке
cartList.addEventListener('click', function (e) {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const id = btn.dataset.id;
  const qty = cart.items[id] || 0;
  if (btn.dataset.act === 'plus') setQty(id, qty + 1);
  if (btn.dataset.act === 'minus') setQty(id, qty - 1);
  if (btn.dataset.act === 'remove') setQty(id, 0);
});

// Чипсы молока (в меню и в шторке — один и тот же выбор)
milkChips.forEach(function (chip) {
  chip.addEventListener('click', function () {
    cart.milk = chip.dataset.milk;
    saveCart();
    render();
  });
});

pickupChips.forEach(function (chip) {
  chip.addEventListener('click', function () {
    cart.pickup = Number(chip.dataset.min);
    saveCart();
    render();
  });
});

nameInput.value = cart.name;
commentInput.value = cart.comment;

nameInput.addEventListener('input', function () { cart.name = nameInput.value; saveCart(); render(); });
commentInput.addEventListener('input', function () { cart.comment = commentInput.value; saveCart(); render(); });

// ===== Шторка «Ваш заказ» =====
function openSheet() {
  sheet.inert = false;
  sheet.classList.add('open');
  backdrop.classList.add('show');
  document.body.classList.add('sheet-open');
  cartBar.setAttribute('aria-expanded', 'true');
  render();
  document.getElementById('cart-close').focus({ preventScroll: true });
}

function closeSheet() {
  if (!sheet.classList.contains('open')) return;
  sheet.classList.remove('open');
  sheet.inert = true;
  backdrop.classList.remove('show');
  document.body.classList.remove('sheet-open');
  cartBar.setAttribute('aria-expanded', 'false');
  render();
  if (cartBar.classList.contains('show')) cartBar.focus({ preventScroll: true });
}

cartBar.addEventListener('click', openSheet);
backdrop.addEventListener('click', closeSheet);
document.getElementById('cart-close').addEventListener('click', closeSheet);
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') closeSheet();
});

// ===== Отправка заказа =====
const toast = document.getElementById('toast');
let toastTimer = null;

function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 2800);
}

sendBtn.addEventListener('click', function (e) {
  const st = getState();
  if (!st.canSend) { e.preventDefault(); return; }

  // пересобираем ссылку прямо перед переходом, чтобы время «к 14:35» было свежим;
  // открывает её сам браузер, а мы сохраняем заказ для админки
  sendBtn.href = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(buildMessage(st));
  const orders = loadJSON(KEYS.orders, []) || [];
  let no = 0;
  orders.forEach(function (o) { if (o.no > no) no = o.no; });

  orders.push({
    id: Date.now().toString(36),
    no: no + 1,
    createdAt: Date.now(),
    name: cart.name.trim(),
    comment: cart.comment.trim(),
    milk: st.hasDrinks ? cart.milk : '',
    pickup: cart.pickup,
    items: st.lines.map(function (l) {
      return { id: l.item.id, title: l.item.title, price: l.price, qty: l.qty };
    }),
    total: st.total,
    status: 'new'
  });
  saveJSON(KEYS.orders, orders);

  // корзину чистим чуть позже: иначе перерисовка подменит ссылку до перехода
  setTimeout(function () {
    cart.items = {};
    cart.comment = '';
    commentInput.value = '';
    saveCart();
    closeSheet();
    showToast('Заказ отправлен в WhatsApp');
  }, 0);
});

// ===== Изменения из админки (или из соседней вкладки) видны сразу =====
window.addEventListener('storage', function (e) {
  if (e.key === KEYS.cart || e.key === null) {
    cart = loadCart();
    if (document.activeElement !== nameInput) nameInput.value = cart.name;
    if (document.activeElement !== commentInput) commentInput.value = cart.comment;
  }
  if (e.key === KEYS.cart || e.key === KEYS.settings || e.key === null) render();
});

// Карусель отзывов: стрелки листают ленту на ширину одной карточки.
const track = document.getElementById('reviews-track');
const prev = document.getElementById('prev');
const next = document.getElementById('next');

function step() {
  const card = track.querySelector('blockquote');
  const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
  return card.offsetWidth + gap;
}

prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: 'smooth' }); });
next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: 'smooth' }); });

// стрелка гаснет, когда листать дальше некуда
function updateArrows() {
  prev.disabled = track.scrollLeft <= 2;
  next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
}

track.addEventListener('scroll', updateArrows);
window.addEventListener('resize', updateArrows);
updateArrows();

// ===== Шапка: становится плотнее после прокрутки =====
const header = document.querySelector('.header');

window.addEventListener('scroll', function () {
  header.classList.toggle('scrolled', window.scrollY > 20);
}, { passive: true });

// ===== Навигация: плашка плавно перетекает под ссылку =====
const nav = document.querySelector('.nav');
const pill = nav.querySelector('.nav-pill');
const navLinks = nav.querySelectorAll('a');
let current = null; // ссылка на секцию, которую сейчас видно

function moveTo(link) {
  navLinks.forEach(function (l) { l.classList.toggle('lit', l === link); });
  if (!link) { pill.style.opacity = 0; return; }
  pill.style.opacity = 1;
  pill.style.width = link.offsetWidth + 'px';
  pill.style.transform = 'translateX(' + link.offsetLeft + 'px)';
}

navLinks.forEach(function (link) {
  link.addEventListener('mouseenter', function () { moveTo(link); });
});

// убрали мышку — плашка возвращается к текущей секции
nav.addEventListener('mouseleave', function () { moveTo(current); });

// какая секция сейчас на экране — ту ссылку и подсвечиваем
const spy = new IntersectionObserver(function (entries) {
  entries.forEach(function (e) {
    if (!e.isIntersecting) return;
    current = nav.querySelector('a[href="#' + e.target.id + '"]'); // у главного экрана id нет → null
    if (!nav.matches(':hover')) moveTo(current);
  });
}, { rootMargin: '-45% 0px -50% 0px' });

document.querySelectorAll('.hero, #menu, #preorder, #reviews, #contacts').forEach(function (s) { spy.observe(s); });

// ===== Секции мягко проявляются при прокрутке =====
const revealer = new IntersectionObserver(function (entries) {
  entries.forEach(function (e) {
    if (e.isIntersecting) {
      e.target.classList.add('in');
      revealer.unobserve(e.target); // проявилась один раз — больше не следим
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach(function (el) { revealer.observe(el); });

// ===== Шаги предзаказа по очереди загораются тёплым светом =====
const steps = document.querySelectorAll('.steps li');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let stepIndex = 0;
let stepTimer = null;

function light(i) {
  steps.forEach(function (s, k) { s.classList.toggle('lit', k === i); });
}

function startSteps() {
  if (calm || stepTimer) return;
  light(stepIndex);
  stepTimer = setInterval(function () {
    stepIndex = (stepIndex + 1) % steps.length;
    light(stepIndex);
  }, 1800);
}

function stopSteps() {
  clearInterval(stepTimer);
  stepTimer = null;
}

// навёл на шаг — горит он, убрал — подсветка снова идёт по кругу
steps.forEach(function (s, k) {
  s.addEventListener('mouseenter', function () { stopSteps(); stepIndex = k; light(k); });
  s.addEventListener('mouseleave', startSteps);
});

// крутим подсветку только пока блок на экране
new IntersectionObserver(function (entries) {
  entries.forEach(function (e) { e.isIntersecting ? startSteps() : stopSteps(); });
}, { threshold: 0.4 }).observe(document.getElementById('preorder'));

// ===== Бегущая строка не крутится, пока её не видно — экономим батарею =====
const ticker = document.querySelector('.ticker');

new IntersectionObserver(function (entries) {
  ticker.classList.toggle('offscreen', !entries[0].isIntersecting);
}).observe(ticker);

// ===== Открыто сейчас или нет — считаем по времени Алматы =====
const statusEl = document.getElementById('open-status');
const OPEN_HOUR = 8, CLOSE_HOUR = 22;

function updateStatus() {
  // если в админке выставили «Закрыто вручную» — это важнее расписания
  if (getSettings().closed) {
    statusEl.textContent = 'Сейчас закрыто';
    statusEl.className = 'status closed';
    return;
  }
  // берём текущий час именно в Алматы, даже если человек открыл сайт из другого города
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Almaty' }).format(new Date()));
  const isOpen = hour >= OPEN_HOUR && hour < CLOSE_HOUR;
  statusEl.textContent = isOpen ? 'Открыто до 22:00' : 'Закрыто · откроемся в 8:00';
  statusEl.className = 'status ' + (isOpen ? 'open' : 'closed');
}

render(); // первая отрисовка меню и корзины (заодно обновит статус)
setInterval(updateStatus, 60000); // раз в минуту обновляем
