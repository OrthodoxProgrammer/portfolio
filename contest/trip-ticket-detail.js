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
    seats: [
      { type: 'Сидячий', availability: 'Мест нет', fare: '≈ 1 555 ₽', soldOut: true },
      { type: 'Плацкарт', availability: '6 нижних, 26 верхних', fare: 'от 2 631 ₽', oldFare: '2 923 ₽' },
      { type: 'Купе', fare: 'от 3 289 ₽' },
    ],
    fare: 'от 2 631 ₽',
    oldFare: '2 923 ₽',
  },
  '056М': {
    name: '056М Урал',
    caption: 'Фирменный · проходящий',
    duration: '11 ч 12 мин в пути',
    departure: '13:15',
    arrival: '00:27',
    nextDay: true,
    destination: 'Казань-2 — Восстание Пасс.',
    seats: [
      { type: 'Плацкарт', availability: '13 нижних, 85 верхних' },
      { type: 'Купе', availability: '35 нижних, 52 верхних' },
      { type: 'СВ' },
    ],
  },
};

function createTripTicketDetail(section, total, formatDate) {
  const carrier = section.querySelector('[data-ticket-carrier]');
  const passenger = section.querySelector('[data-ticket-passenger]');
  const logo = section.querySelector('.trip-ticket-detail__logo');
  const times = section.querySelectorAll('[data-ticket-time]');
  const places = section.querySelectorAll('[data-ticket-place]');
  const journeyNote = section.querySelector('.trip-ticket-detail__journey-note');
  const termsSection = section.querySelector('[aria-labelledby="trip-ticket-terms-title"]');
  const termList = section.querySelector('.trip-ticket-detail__term-list');
  const stopsSection = section.querySelector('[aria-labelledby="trip-train-stops-title"]');
  const stopRows = stopsSection.querySelector('tbody');
  const seatsSection = section.querySelector('[aria-labelledby="trip-train-seats-title"]');
  const seatRows = seatsSection.querySelector('ul');
  const oldFare = total.querySelector('[data-ticket-old-fare]');
  const fareNote = total.querySelector('[data-ticket-fare-note]');

  function setStop(stop, heading, caption) {
    stop.firstElementChild.textContent = heading;
    stop.lastElementChild.textContent = caption;
  }

  function renderTrain(train, date) {
    const arrivalDate = new Date(date);
    if (train.nextDay) arrivalDate.setDate(arrivalDate.getDate() + 1);
    carrier.textContent = train.name;
    passenger.textContent = train.caption;
    setStop(times[0], train.departure, formatDate.format(date));
    setStop(times[1], train.arrival, formatDate.format(arrivalDate));
    setStop(places[0], 'Москва', 'Казанский вокзал');
    setStop(places[1], 'Казань', train.destination);
    setStop(journeyNote, train.duration, 'Время местное');

    stopsSection.hidden = !train.stops;
    for (const [station, ...values] of train.stops ?? []) {
      const row = stopRows.insertRow();
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = station;
      row.append(name);
      for (const value of values) row.insertCell().textContent = value;
    }

    seatsSection.hidden = false;
    for (const seat of train.seats) {
      const row = document.createElement('li');
      row.className = 'trip-ticket-detail__seat';
      row.classList.toggle('trip-ticket-detail__seat--sold-out', Boolean(seat.soldOut));
      const description = document.createElement('div');
      const type = document.createElement('p');
      type.className = 'trip-ticket-detail__headline';
      type.textContent = seat.type;
      description.append(type);
      if (seat.availability) {
        const availability = document.createElement('p');
        availability.className = 'trip-ticket-detail__caption';
        availability.textContent = seat.availability;
        description.append(availability);
      }
      row.append(description);
      if (seat.fare) {
        const prices = document.createElement('div');
        prices.className = 'trip-ticket-detail__seat-price';
        const fare = document.createElement('p');
        fare.className = 'trip-ticket-detail__headline';
        fare.textContent = seat.fare;
        prices.append(fare);
        if (seat.oldFare) {
          const previous = document.createElement('s');
          previous.className = 'trip-ticket-detail__caption';
          previous.textContent = seat.oldFare;
          prices.append(previous);
        }
        row.append(prices);
      }
      seatRows.append(row);
    }
  }

  return (button, date) => {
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
    seatRows.replaceChildren();
    termList.replaceChildren();

    total.firstElementChild.textContent = train?.fare ?? card.querySelector('.trip-ticket__price').textContent;
    oldFare.hidden = !train?.oldFare;
    oldFare.textContent = train?.oldFare ?? '';
    fareNote.textContent = luggageIncluded ? 'за 1 пассажира · багаж включён' : 'за 1 пассажира';
    if (train) {
      renderTrain(train, date);
      return;
    }

    carrier.textContent = carrierName;
    passenger.textContent = luggageIncluded ? 'Эконом · 1 пассажир' : '1 пассажир';
    const [departure, arrival] = card.querySelectorAll('time');
    setStop(times[0], departure.textContent, formatDate.format(date));
    setStop(times[1], arrival.textContent, formatDate.format(date));
    const [origin, destination] = card.querySelector('.trip-ticket__stops').children;
    setStop(places[0], 'Москва', `Шереметьево, ${origin.textContent}`);
    setStop(places[1], 'Казань', `Казань, ${destination.textContent}`);
    setStop(journeyNote, '1 ч 35 мин · Прямой', 'Время вылета и прилёта — местное');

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
