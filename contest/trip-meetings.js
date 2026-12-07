const kazanMeetingAddresses = [
  ['ул. Пушкина, 12', [49.122, 55.7885]],
  ['ул. Пушкина, 29', [49.126, 55.791]],
  ['ул. Баумана, 19', [49.110, 55.791]],
  ['ул. Баумана, 58', [49.116, 55.786]],
  ['ул. Кремлёвская, 18', [49.118, 55.7915]],
  ['ул. Кремлёвская, 35', [49.124, 55.7895]],
  ['ул. Петербургская, 50', [49.133, 55.777]],
  ['ул. Татарстан, 20', [49.113, 55.780]],
  ['ул. Чистопольская, 32', [49.125, 55.819]],
  ['ул. Декабристов, 85', [49.091, 55.817]],
  ['ул. Вишневского, 26', [49.151, 55.785]],
  ['ул. Университетская, 2', [49.120, 55.785]],
  ['ул. Горького, 10', [49.131, 55.794]],
];

function normalizeMeetingAddress(value) {
  return value.toLocaleLowerCase('ru').replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function setupTripMeetings(section, { onEdit, onSelect, reduceMotion }) {
  const places = section.querySelector('.trip-meetings__places');
  const panelContent = section.querySelector('.trip-meetings__panel-content');
  const map = setupMeetingMap(section, reduceMotion);
  const matches = section.querySelector('.trip-meetings__matches');
  const results = matches.querySelector('ul');
  const status = matches.querySelector('[role="status"]');
  const addPlace = section.querySelector('.trip-meetings__add');
  const submit = section.querySelector('.trip-meetings__submit');
  const confirmed = new WeakMap();
  let editing;

  function updatePlaces() {
    let hasAddress = false;
    const canRemovePlace = places.children.length > 1;
    for (const [index, place] of [...places.children].entries()) {
      const number = index + 1;
      const isConfirmed = confirmed.has(place.querySelector('input'));
      const remove = place.querySelector('.trip-meetings__remove');
      place.querySelector('span').textContent = `Место встречи ${number}`;
      remove.setAttribute('aria-label', `Удалить место встречи ${number}`);
      remove.hidden = !canRemovePlace;
      map.numberPin(place, number);
      hasAddress ||= isConfirmed;
    }
    addPlace.hidden = !hasAddress;
    submit.hidden = !hasAddress;
    submit.disabled = !hasAddress;
  }

  function renderMatches() {
    const query = normalizeMeetingAddress(editing.value);
    const tokens = query.split(' ').filter(token => token !== 'ул');
    const items = [];
    if (query && tokens.length) {
      for (const [index, [address]] of kazanMeetingAddresses.entries()) {
        const searchable = normalizeMeetingAddress(`${address} Казань улица`);
        if (!tokens.every(token => searchable.includes(token))) continue;
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.address = index;
        button.textContent = address;
        item.append(button);
        items.push(item);
      }
    }
    results.replaceChildren(...items);
    status.textContent = query && tokens.length && !items.length ? 'Ничего не найдено' : '';
    matches.hidden = !items.length && !status.textContent;
    matches.scrollTop = 0;
  }

  function endEditing() {
    if (!editing) return;
    const place = confirmed.get(editing);
    if (place) editing.value = place.address;
    editing = null;
    matches.hidden = true;
  }

  function startEditing(event) {
    const input = event.target.closest('input');
    if (!input) return;
    if (editing !== input) {
      endEditing();
      editing = input;
      renderMatches();
    }
    onEdit(input);
    const place = input.closest('label').getBoundingClientRect();
    const viewport = panelContent.getBoundingClientRect();
    if (place.bottom > viewport.bottom) panelContent.scrollTop += place.bottom - viewport.bottom;
    else if (place.top < viewport.top) panelContent.scrollTop += place.top - viewport.top;
  }

  function chooseAddress(index) {
    if (!editing) return;
    const [address, coordinates] = kazanMeetingAddresses[index];
    const place = editing.closest('.trip-meetings__place');
    confirmed.set(editing, { address, coordinates });
    editing.value = address;
    updatePlaces();
    onSelect();
    map.pin(place, [...places.children].indexOf(place) + 1, address, coordinates);
    addPlace.focus({ preventScroll: true });
  }

  function removePlace(place) {
    if (places.children.length < 2) return;
    const input = place.querySelector('input');
    if (editing === input) onSelect();
    confirmed.delete(input);
    map.removePin(place);

    const neighbour = place.nextElementSibling ?? place.previousElementSibling;
    place.remove();
    updatePlaces();
    const neighbourRemove = neighbour.querySelector('.trip-meetings__remove');
    const nextFocus = neighbourRemove.hidden
      ? (addPlace.hidden ? neighbour.querySelector('input') : addPlace)
      : neighbourRemove;
    (editing ?? nextFocus).focus();
  }

  places.addEventListener('focusin', startEditing);
  places.addEventListener('click', event => {
    const remove = event.target.closest('.trip-meetings__remove');
    if (remove) removePlace(remove.closest('.trip-meetings__place'));
    else startEditing(event);
  });
  places.addEventListener('input', event => {
    if (event.target === editing) renderMatches();
  });
  matches.addEventListener('click', event => {
    const button = event.target.closest('button[data-address]');
    if (button) chooseAddress(Number(button.dataset.address));
  });
  places.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' || event.target !== editing || matches.hidden) return;
    const first = results.querySelector('button');
    if (!first) return;
    event.preventDefault();
    first.focus();
  });

  addPlace.addEventListener('click', () => {
    const lastInput = places.lastElementChild.querySelector('input');
    if (!confirmed.has(lastInput)) {
      lastInput.focus({ preventScroll: true });
      return;
    }
    const place = places.firstElementChild.cloneNode(true);
    const input = place.querySelector('input');
    input.value = '';
    places.append(place);
    updatePlaces();
    input.focus({ preventScroll: true });
  });

  return {
    endEditing,
    selectedPlaces() {
      return [...places.querySelectorAll('input')].map(input => confirmed.get(input)).filter(Boolean);
    },
    showMap: map.show,
    copyMapTo: map.copyTo,
    focusInitial() {
      const input = places.firstElementChild.querySelector('input');
      (confirmed.has(input) ? section.querySelector('h2') : input).focus({ preventScroll: true });
    },
    selectFirst() {
      const first = matches.hidden ? null : results.querySelector('button');
      if (!first) return false;
      first.click();
      return true;
    },
  };
}
