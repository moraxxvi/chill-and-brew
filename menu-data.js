// ===== Общие данные: меню и хранилище =====
// Этот файл подключают и сайт (index.html), и админка (admin.html),
// чтобы меню было описано в одном месте.
// Все позиции и цены вымышленные (демо).

// Исходное меню. Админка может поменять цену и наличие, но не сам этот список.
const MENU = [
  // Классика
  { id: 'espresso',   cat: 'classic', title: 'Эспрессо',   desc: 'Двойной шот на зерне из Эфиопии.',            price: 900,  img: 'img/espresso.webp',    alt: 'Двойной эспрессо в тёмной керамической чашке' },
  { id: 'americano',  cat: 'classic', title: 'Американо',  desc: 'Эспрессо и горячая вода, 300 мл.',            price: 1100, img: 'img/americano.webp',   alt: 'Американо в тёмной керамической чашке' },
  { id: 'cappuccino', cat: 'classic', title: 'Капучино',   desc: 'Эспрессо и плотная молочная пена.',           price: 1500, img: 'img/cappuccino.webp',  alt: 'Капучино с латте-артом в виде сердца' },
  { id: 'flat-white', cat: 'classic', title: 'Флэт уайт',  desc: 'Двойной эспрессо, меньше молока, ярче вкус.', price: 1700, img: 'img/flat-white.webp',  alt: 'Флэт уайт с латте-артом' },

  // Авторский
  { id: 'cinnamon-cocoa', cat: 'signature', title: 'Корица и какао',    desc: 'Капучино с корицей и посыпкой из какао.', price: 1900, img: 'img/cinnamon-cocoa.webp', alt: 'Капучино, посыпанный какао, с палочкой корицы' },
  { id: 'caramel-latte',  cat: 'signature', title: 'Карамельный латте', desc: 'Латте с соусом из солёной карамели.',     price: 1900, img: 'img/caramel-latte.webp',  alt: 'Латте с сеткой из карамельного соуса' },
  { id: 'lavender-raf',   cat: 'signature', title: 'Лавандовый раф',    desc: 'Сливочный раф с лавандовым сиропом.',     price: 2100, img: 'img/lavender-raf.webp',   alt: 'Раф с веточкой сушёной лаванды' },

  // Матча
  { id: 'matcha-latte',     cat: 'matcha', title: 'Матча-латте',     desc: 'Японская матча на молоке на выбор.',    price: 2000, img: 'img/matcha-latte.webp',     alt: 'Матча-латте с латте-артом' },
  { id: 'dalgona-matcha',   cat: 'matcha', title: 'Далгона-матча',   desc: 'Взбитая матча поверх холодного молока.', price: 2200, img: 'img/dalgona-matcha.webp',   alt: 'Холодная далгона-матча в стеклянной кружке' },
  { id: 'blueberry-matcha', cat: 'matcha', title: 'Черничная матча', desc: 'Матча с черничным пюре и льдом.',        price: 2300, img: 'img/blueberry-matcha.webp', alt: 'Слоистая черничная матча с ягодами сверху' },

  // Десерты
  { id: 'cheesecake',       cat: 'desserts', title: 'Сан-Себастьян',       desc: 'Баскский чизкейк с карамельной корочкой.', price: 2200, img: 'img/cheesecake.webp',       alt: 'Кусок баскского чизкейка с карамельной корочкой' },
  { id: 'almond-croissant', cat: 'desserts', title: 'Миндальный круассан', desc: 'Слоёное тесто, миндальный крем.',          price: 1400, img: 'img/almond-croissant.webp', alt: 'Круассан с миндальными лепестками' },
  { id: 'brownie',          cat: 'desserts', title: 'Брауни',              desc: 'Тёмный шоколад, влажная серединка.',       price: 1200, img: 'img/brownie.webp',          alt: 'Шоколадный брауни на тёмной тарелке' }
];

// Номер WhatsApp для заказов (вымышленный, демо). Только цифры, без «+».
const WHATSAPP_NUMBER = '77001234567'; // тот же номер, что в контактах

// Варианты молока и времени, через которое заберут заказ
const MILKS = ['Обычное', 'Овсяное', 'Миндальное', 'Кокосовое'];
const PICKUP_MINUTES = [10, 15, 20, 30];

// Ключи в localStorage — по ним сайт и админка находят общие данные
const KEYS = {
  cart: 'cb_cart',         // корзина посетителя
  orders: 'cb_orders',     // отправленные заказы (видит админка)
  settings: 'cb_settings'  // настройки из админки: цены, стоп-лист, акция, «закрыто»
};

// Читаем JSON из localStorage; если там пусто или мусор — отдаём запасное значение
function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    // например, приватный режим Safari — просто не сохраняем
  }
}

// Настройки админки с запасными значениями для всех полей
function getSettings() {
  const s = loadJSON(KEYS.settings, {}) || {};
  return {
    closed: !!s.closed,
    promoOn: !!s.promoOn,
    promoText: typeof s.promoText === 'string' ? s.promoText : '',
    stock: s.stock && typeof s.stock === 'object' ? s.stock : {},   // { id: false } — закончилось
    prices: s.prices && typeof s.prices === 'object' ? s.prices : {} // { id: 1700 } — новая цена
  };
}

// Цена позиции: из админки, если там задана корректная, иначе из MENU
function priceOf(item, settings) {
  const p = settings.prices[item.id];
  return Number.isInteger(p) && p > 0 ? p : item.price;
}

// В наличии, если админка не пометила «закончилось»
function inStock(item, settings) {
  return settings.stock[item.id] !== false;
}

function findItem(id) {
  for (let i = 0; i < MENU.length; i++) {
    if (MENU[i].id === id) return MENU[i];
  }
  return null;
}

// 1500 → «1 500 ₸»
function formatPrice(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸';
}

// Склонение: 1 позиция, 2 позиции, 5 позиций
function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
  return many;
}

// Время в Алматы в виде «14:35»
function almatyTime(date) {
  return new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Almaty' }).format(date);
}
