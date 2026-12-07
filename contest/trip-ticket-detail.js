const carryOn = ['Ручная кладь 10 кг', 'Включена в стоимость'];
const flightTerms = {
  aeroflot: [
    ['Багаж 20 кг', 'Включён в стоимость'],
    carryOn,
    ['Обмен со сбором', 'Возможна доплата до нового тарифа'],
    ['Без возврата', 'Возврат по тарифу не предусмотрен'],
  ],
  s7: [
    ['Без багажа', 'Багаж не входит в стоимость'],
    carryOn,
  ],
};

const trainDetails = {
  '130Х': {
    name: 'Поезд 130Х',
    caption: 'ФПК',
    duration: '13 ч 7 мин в пути',
    departure: '00:20',
    arrival: '13:27',
    destination: 'Казань Пасс',
    stops: [
      ['Нечаевская', '03:18', '2 мин', '03:20'],
      ['Вековка', '03:38', '28 мин', '04:06'],
      ['Добрятино', '04:35', '2 мин', '04:37'],
      ['Муром-1', '05:09', '2 мин', '05:11'],
      ['Мухтолово', '06:18', '2 мин', '06:20'],
      ['Арзамас-2', '07:06', '2 мин', '07:08'],
      ['Сергач', '08:54', '2 мин', '08:56'],
      ['Шумерля', '09:45', '2 мин', '09:47'],
      ['Канаш-1', '10:50', '2 мин', '10:52'],
      ['Зелёный Дол', '12:22', '2 мин', '12:24'],
    ],
    returnStops: [
      ['Зелёный Дол', '03:15', '2 мин', '03:17'],
      ['Канаш-1', '03:42', '2 мин', '03:44'],
      ['Шумерля', '04:03', '2 мин', '04:05'],
      ['Сергач', '04:24', '2 мин', '04:26'],
      ['Арзамас-2', '05:01', '2 мин', '05:03'],
      ['Мухтолово', '05:19', '2 мин', '05:21'],
      ['Муром-1', '05:43', '2 мин', '05:45'],
      ['Добрятино', '05:55', '2 мин', '05:57'],
      ['Вековка', '06:12', '28 мин', '06:40'],
      ['Нечаевская', '06:51', '2 мин', '06:53'],
    ],
    carriageClasses: [
      {
        type: 'Купе', fare: 3289,
        wagons: [[2, [5, 6, 15, 16]], [3, [9, 10, 23, 24]], [4, [1, 2, 29, 30]], [5, [13, 14, 33, 34]]],
      },
      {
        type: 'Плацкарт', availability: '6 нижних, 26 верхних', fare: 2631, oldFare: 2923,
        wagons: [[7, [8, 12, 21, 22]], [8, [14, 19, 20, 42]], [9, [10, 27, 28, 48]], [10, [16, 32, 35, 36]]],
      },
    ],
  },
  '056М': {
    name: '056М Урал',
    caption: 'Фирменный · проходящий',
    duration: '11 ч 12 мин в пути',
    departure: '13:15',
    arrival: '00:27',
    nextDay: true,
    destination: 'Казань-2 — Восстание Пасс.',
    carriageClasses: [
      {
        type: 'Купе', availability: '35 нижних, 52 верхних', fare: 4025,
        wagons: [[3, [1, 2, 17, 18]], [4, [7, 8, 25, 26]], [5, [11, 12, 31, 32]], [6, [5, 6, 21, 22]]],
      },
      {
        type: 'Плацкарт', availability: '13 нижних, 85 верхних', fare: 2372,
        wagons: [[8, [3, 4, 38, 40]], [9, [9, 10, 26, 28]], [10, [14, 16, 39, 40]], [11, [23, 24, 50, 52]]],
      },
    ],
  },
};

const trainFareFormat = new Intl.NumberFormat('ru-RU');

function formatTrainFare(amount) {
  return `${trainFareFormat.format(amount)} ₽`;
}

function describeTicketTimes(departure, arrival) {
  const toMinutes = time => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };
  const elapsed = toMinutes(arrival) - toMinutes(departure);
  const nextDay = elapsed < 0;
  const duration = nextDay ? elapsed + 24 * 60 : elapsed;
  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;
  return {
    nextDay,
    duration: [hours ? `${hours} ч` : '', minutes ? `${minutes} мин` : ''].filter(Boolean).join(' '),
  };
}

function setTicketDisclosure(button, content) {
  function setExpanded(expanded) {
    content.hidden = !expanded;
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? 'Показать меньше' : 'Показать больше';
  }

  setExpanded(false);
  button.onclick = () => setExpanded(content.hidden);
}

function createWagonPlaces(wagon, numbers, hasSideSeats, onChoose) {
  const map = document.createElement('div');
  map.className = 'trip-ticket-detail__places';
  map.setAttribute('aria-hidden', 'true');
  const availableBerths = new Map();

  function makeBerth(number) {
    const berth = document.createElement('span');
    berth.className = 'trip-ticket-detail__berth';
    if (numbers.includes(number)) {
      berth.setAttribute('data-available', '');
      berth.textContent = number;
      availableBerths.set(number, berth);
    }
    return berth;
  }

  for (let index = 0; index < 9; index++) {
    const compartment = document.createElement('div');
    compartment.className = 'trip-ticket-detail__compartment';
    const first = index * 4 + 1;
    compartment.append(...[first + 1, first + 3, first, first + 2].map(makeBerth));
    if (hasSideSeats) {
      const side = document.createElement('div');
      side.className = 'trip-ticket-detail__side-berths';
      side.append(makeBerth(54 - 2 * index), makeBerth(53 - 2 * index));
      compartment.append(side);
    }
    map.append(compartment);
  }
  const controls = document.createElement('div');
  controls.className = 'trip-ticket-detail__available-places';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', `Доступные места в вагоне ${wagon}`);
  for (const number of numbers) {
    const place = document.createElement('button');
    const position = number % 2 ? 'нижнее' : 'верхнее';
    place.type = 'button';
    place.textContent = number;
    place.title = `Место ${number}, ${position}`;
    place.setAttribute('aria-pressed', 'false');
    place.setAttribute('aria-label', `Вагон ${wagon}, место ${number}, ${position}`);
    place.addEventListener('click', () => onChoose(number, place, availableBerths.get(number)));
    controls.append(place);
  }
  return [map, controls];
}

function renderTrainWagons(seatsSection, carriageClasses, onPlaceSelected) {
  const groups = seatsSection.querySelector('.trip-ticket-detail__wagon-groups');
  const template = seatsSection.querySelector('template');
  let selectedPlace;
  let selectedBerth;
  groups.replaceChildren();

  for (const [index, category] of carriageClasses.entries()) {
    const group = template.content.firstElementChild.cloneNode(true);
    group.querySelector('h3').textContent = category.type;
    const availability = group.querySelector('.trip-ticket-detail__wagon-class .trip-ticket-detail__caption');
    availability.textContent = category.availability ?? '';
    availability.hidden = !category.availability;
    const price = group.querySelector('.trip-ticket-detail__seat-price');
    price.querySelector('p').textContent = `от ${formatTrainFare(category.fare)}`;
    const previous = price.querySelector('s');
    previous.hidden = !category.oldFare;
    previous.textContent = category.oldFare ? formatTrainFare(category.oldFare) : '';

    const [visible, extra] = group.querySelectorAll('ul');
    extra.id = `trip-train-more-wagons-${index}`;
    const more = group.querySelector('.trip-ticket-detail__more');
    more.setAttribute('aria-controls', extra.id);
    more.hidden = category.wagons.length <= 2;
    setTicketDisclosure(more, extra);

    for (const [position, [wagon, numbers]] of category.wagons.entries()) {
      const item = document.createElement('li');
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = `Вагон ${wagon}`;
      const seating = createWagonPlaces(wagon, numbers, category.type === 'Плацкарт', (number, place, berth) => {
        selectedPlace?.setAttribute('aria-pressed', 'false');
        selectedBerth?.removeAttribute('data-selected');
        place.setAttribute('aria-pressed', 'true');
        berth.setAttribute('data-selected', '');
        selectedPlace = place;
        selectedBerth = berth;
        onPlaceSelected(category, wagon, number);
        place.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
      details.append(summary, ...seating);
      item.append(details);
      (position < 2 ? visible : extra).append(item);
    }
    groups.append(group);
  }
}

function createTripTicketDetail(section, total, formatDate, onPlaceSelected) {
  const carrier = section.querySelector('[data-ticket-carrier]');
  const passenger = section.querySelector('[data-ticket-passenger]');
  const logo = section.querySelector('.trip-ticket-detail__logo');
  const times = section.querySelectorAll('[data-ticket-time]');
  const places = section.querySelectorAll('[data-ticket-place]');
  const journeyNote = section.querySelector('.trip-ticket-detail__journey-note');
  const termsSection = section.querySelector('[aria-labelledby="trip-ticket-terms-title"]');
  const termList = section.querySelector('.trip-ticket-detail__term-list');
  const stopsSection = section.querySelector('[aria-labelledby="trip-train-stops-title"]');
  const [stopRows, extraStops] = stopsSection.querySelectorAll('tbody');
  const moreStops = stopsSection.querySelector('button');
  const seatsSection = section.querySelector('[aria-labelledby="trip-train-seats-title"]');
  const oldFare = total.querySelector('[data-ticket-old-fare]');
  const fareNote = total.querySelector('[data-ticket-fare-note]');

  function setStop(stop, heading, caption) {
    stop.firstElementChild.textContent = heading;
    stop.lastElementChild.textContent = caption;
  }

  function renderTrain(train, date, returnRoute) {
    const arrivalDate = new Date(date);
    const nextDay = returnRoute?.nextDay ?? train.nextDay;
    if (nextDay) arrivalDate.setDate(arrivalDate.getDate() + 1);
    carrier.textContent = train.name;
    passenger.textContent = train.caption;
    setStop(times[0], returnRoute?.departure ?? train.departure, formatDate.format(date));
    setStop(times[1], returnRoute?.arrival ?? train.arrival, formatDate.format(arrivalDate));
    if (returnRoute) {
      setStop(places[0], returnRoute.city, returnRoute.departureStation);
      setStop(places[1], 'Москва', returnRoute.destination);
    } else {
      setStop(places[0], 'Москва', 'Казанский вокзал');
      setStop(places[1], 'Казань', train.destination);
    }
    setStop(journeyNote, returnRoute ? `${returnRoute.duration} в пути` : train.duration, 'Время местное');

    const stops = returnRoute?.stops ?? train.stops ?? [];
    stopsSection.hidden = stops.length === 0;
    moreStops.hidden = stops.length <= 5;
    setTicketDisclosure(moreStops, extraStops);
    for (const [index, [station, ...values]] of stops.entries()) {
      const row = (index < 5 ? stopRows : extraStops).insertRow();
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = station;
      row.append(name);
      for (const value of values) row.insertCell().textContent = value;
    }

    seatsSection.hidden = false;
    renderTrainWagons(seatsSection, train.carriageClasses, (category, wagon, number) => {
      total.firstElementChild.textContent = formatTrainFare(category.fare);
      oldFare.hidden = !category.oldFare;
      oldFare.textContent = category.oldFare ? formatTrainFare(category.oldFare) : '';
      fareNote.textContent = `${category.type} · вагон ${wagon} · место ${number}`;
      onPlaceSelected();
    });
  }

  return (button, date, returnCity) => {
    const card = button.closest('.trip-ticket');
    const kind = button.dataset.ticket;
    const train = trainDetails[button.dataset.train];
    const luggageIncluded = kind === 'aeroflot';
    const artwork = card.querySelector('.trip-ticket__logo').cloneNode(true);
    const image = train ? artwork.querySelector('img') : artwork;
    const carrierName = image.alt;
    image.alt = '';
    logo.replaceChildren(artwork);
    termsSection.hidden = Boolean(train);
    stopsSection.hidden = true;
    seatsSection.hidden = true;
    stopRows.replaceChildren();
    extraStops.replaceChildren();
    termList.replaceChildren();

    total.firstElementChild.textContent = train ? '' : card.querySelector('.trip-ticket__price').textContent;
    oldFare.hidden = true;
    oldFare.textContent = '';
    fareNote.textContent = train ? '' : luggageIncluded ? 'за 1 пассажира · багаж включён' : 'за 1 пассажира';
    const [departure, arrival] = [...card.querySelectorAll('time')].map(time => time.textContent);
    const [origin, destination] = [...card.querySelector('.trip-ticket__stops').children].map(stop => stop.textContent);
    const returnTimes = returnCity ? describeTicketTimes(departure, arrival) : null;
    if (train) {
      const isKazan = returnCity?.toLocaleLowerCase('ru') === 'казань';
      const returnRoute = returnCity ? {
        city: returnCity,
        departureStation: isKazan ? train.destination : '',
        stops: (isKazan ? train.returnStops : null) ?? [],
        departure, arrival, destination, ...returnTimes,
      } : null;
      renderTrain(train, date, returnRoute);
      return;
    }

    carrier.textContent = carrierName;
    passenger.textContent = luggageIncluded ? 'Эконом · 1 пассажир' : '1 пассажир';
    const arrivalDate = new Date(date);
    if (returnTimes?.nextDay) arrivalDate.setDate(arrivalDate.getDate() + 1);
    setStop(times[0], departure, formatDate.format(date));
    setStop(times[1], arrival, formatDate.format(arrivalDate));
    if (returnCity) {
      const airport = destination === 'DME' ? 'Домодедово' : 'Шереметьево';
      setStop(places[0], returnCity, origin === returnCity ? '' : `${returnCity}, ${origin}`);
      setStop(places[1], 'Москва', `${airport}, ${destination}`);
    } else {
      setStop(places[0], 'Москва', `Шереметьево, ${origin}`);
      setStop(places[1], 'Казань', `Казань, ${destination}`);
    }
    setStop(journeyNote, `${returnTimes?.duration ?? '1 ч 35 мин'} · Прямой`, 'Время вылета и прилёта — местное');

    for (const [index, [name, description]] of (flightTerms[kind] ?? []).entries()) {
      const item = document.createElement('div');
      item.className = 'trip-ticket-detail__stop';
      item.classList.toggle('trip-ticket-detail__term--separated', index === 2);
      const label = document.createElement('dt');
      label.className = 'trip-ticket-detail__headline';
      label.textContent = name;
      const note = document.createElement('dd');
      note.className = 'trip-ticket-detail__caption';
      note.textContent = description;
      item.append(label, note);
      termList.append(item);
    }
  };
}
