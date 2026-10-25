// Вкладки меню: по клику показываем только напитки нужной категории.
const tabs = document.querySelectorAll('.tab');
const items = document.querySelectorAll('.item');

tabs.forEach(function (tab) {
  tab.addEventListener('click', function () {
    const cat = tab.dataset.cat; // берём категорию из data-cat="..."

    // подсвечиваем нажатую вкладку, с остальных снимаем
    tabs.forEach(function (t) {
      t.classList.toggle('active', t === tab);
      t.setAttribute('aria-selected', t === tab);
    });

    // карточка видна, только если её категория совпадает
    let n = 0;
    items.forEach(function (item) {
      item.hidden = item.dataset.cat !== cat;
      // видимые карточки выезжают по очереди, с задержкой 70 мс друг за другом
      if (!item.hidden) item.style.animationDelay = (n++ * 70) + 'ms';
    });
  });
});

// Чипсы молока: можно выбрать только одно, как в макете.
const chips = document.querySelectorAll('.chip');

chips.forEach(function (chip) {
  chip.addEventListener('click', function () {
    chips.forEach(function (c) {
      c.classList.toggle('active', c === chip);
      c.setAttribute('aria-pressed', c === chip);
    });
  });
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
  // берём текущий час именно в Алматы, даже если человек открыл сайт из другого города
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Almaty' }).format(new Date()));
  const isOpen = hour >= OPEN_HOUR && hour < CLOSE_HOUR;
  statusEl.textContent = isOpen ? 'Открыто до 22:00' : 'Закрыто · откроемся в 8:00';
  statusEl.className = 'status ' + (isOpen ? 'open' : 'closed');
}

updateStatus();
setInterval(updateStatus, 60000); // раз в минуту обновляем
