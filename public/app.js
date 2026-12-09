'use strict';

const control = (id) => document.getElementById(id);
const form = control('booking-form');
const feedback = control('feedback');
const roomsList = control('room-list');
const usd = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 0});
const ROOM_DETAILS = {
  courtyard: {type: 'Garden-facing studio', description: 'Warm timber and soft linen, with light from the inner courtyard.', alt: 'Sunlit studio with oak furnishings and an oatmeal linen bed'},
  harbor: {type: 'Coastal loft', description: 'A room with space to spread out and a view across the water.', alt: 'Loft bedroom overlooking the sea with pale bedding and navy accents'},
};
let rooms = {};
let busy = false;

function show(text, kind) {
  feedback.textContent = text;
  feedback.dataset.kind = kind;
}

function details() {
  const fields = Object.fromEntries(['room', 'arrive', 'depart', 'name', 'email'].map(
    (key) => [key, control(key).value.trim()],
  ));
  return {...fields, guests: Number(control('guests').value)};
}

function stayNights(arrive, depart) {
  if (!arrive || !depart) return 0;
  const nights = (Date.parse(depart) - Date.parse(arrive)) / 86400000;
  return Number.isInteger(nights) && nights > 0 && nights <= 30 ? nights : 0;
}

function syncSummary() {
  const {room, arrive, depart, guests} = details();
  const selected = rooms[room];
  const nights = stayNights(arrive, depart);
  control('estimate-heading').textContent = nights ? 'Stay total' : 'Nightly rate';
  control('estimate-price').textContent = selected ? usd.format(selected.nightly * (nights || 1)) : '—';
  control('estimate-detail').textContent = nights && selected ?
    nights + (nights === 1 ? ' night' : ' nights') + ' × ' + usd.format(selected.nightly) :
    'Select dates to see your stay total';
  roomsList.querySelectorAll('[data-room]').forEach((button) => {
    const active = button.dataset.room === room;
    button.setAttribute('aria-pressed', String(active));
    button.textContent = active ? 'Selected' : 'Choose room';
    button.closest('article').classList.toggle('selected', active);
  });
  const count = control('guests');
  if (selected && guests > selected.capacity) {
    control('estimate-detail').textContent = selected.name + ' accommodates up to ' + selected.capacity + ' guests';
    count.setAttribute('aria-describedby', 'estimate-detail');
  } else {
    count.removeAttribute('aria-describedby');
  }
}

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function roomCard(id, room) {
  const info = ROOM_DETAILS[id];
  const card = node('article', 'room-card');
  const visual = node('div', 'room-visual');
  if (info) {
    const image = node('div', 'photo ' + id);
    image.setAttribute('role', 'img');
    image.setAttribute('aria-label', info.alt);
    visual.append(image);
  }
  const copy = node('div', 'room-copy');
  const top = node('div', 'room-top');
  const title = node('div');
  if (info) title.append(node('p', 'room-type', info.type));
  title.append(node('h3', '', room.name));
  const price = node('div', 'room-price');
  price.append(node('strong', '', usd.format(room.nightly)), node('small', '', ' per night'));
  top.append(title, price);
  if (info) copy.append(top, node('p', 'room-description', info.description));
  else copy.append(top);
  const bottom = node('div', 'room-bottom');
  const button = node('button', 'button outline room-choice');
  button.type = 'button';
  button.dataset.room = id;
  button.setAttribute('aria-label', 'Select ' + room.name);
  button.addEventListener('click', () => {
    if (busy) return;
    control('room').value = id;
    show('', 'ok');
    syncSummary();
    if (window.matchMedia('(max-width: 860px)').matches) {
      control('reserve').scrollIntoView({behavior: 'smooth', block: 'start'});
      control('room').focus({preventScroll: true});
    }
  });
  bottom.append(node('span', 'room-capacity', 'Up to ' + room.capacity + ' guests'), button);
  copy.append(bottom);
  card.append(visual, copy);
  return card;
}

function setBusy(value, checking) {
  busy = value;
  form.setAttribute('aria-busy', String(value));
  control('booking-fields').disabled = value;
  for (const button of [control('check'), control('book'), ...roomsList.querySelectorAll('[data-room]')]) {
    button.disabled = value;
  }
  control('check').textContent = value && checking ? 'Checking dates…' : 'Check availability';
  control('book').textContent = value && !checking ? 'Confirming…' : 'Confirm booking';
}

async function request(checking) {
  if (busy) return;
  const data = details();
  setBusy(true, checking);
  show('', 'ok');
  try {
    const query = new URLSearchParams({room: data.room, arrive: data.arrive, depart: data.depart, guests: data.guests});
    const response = checking ? await fetch('/api/availability?' + query) :
      await fetch('/api/bookings', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data),
      });
    const result = await response.json();
    if (!response.ok) {
      show(result.error, 'error');
    } else if (checking) {
      show(result.available ? 'Room is available for these dates.' : 'Room is unavailable for these dates.',
        result.available ? 'ok' : 'error');
    } else {
      show('Booking confirmed · ' + result.reference + ' · ' + result.room + ' · ' + result.nights + ' night(s) · $' + result.total, 'confirmed');
    }
  } catch {
    show('The reservation service is temporarily unavailable.', 'error');
  } finally {
    setBusy(false, checking);
  }
}

form.addEventListener('submit', (event) => {event.preventDefault(); request(false);});
form.addEventListener('input', () => {show('', 'ok'); syncSummary();});
form.addEventListener('change', syncSummary);
control('check').addEventListener('click', () => request(true));

fetch('/api/rooms').then((response) => {
  if (!response.ok) throw new Error('Room list unavailable');
  return response.json();
}).then((data) => {
  rooms = data;
  roomsList.replaceChildren(...Object.entries(rooms).map(([id, room]) => roomCard(id, room)));
  syncSummary();
}).catch(() => {
  roomsList.replaceChildren(node('p', 'loading-rooms', 'Room information could not be loaded. Refresh to try again.'));
  show('Room information could not be loaded.', 'error');
});
