const tripHotelOffers = [
  {
    id: 'noble', name: 'Noble Millennium Panorama 5★', image: 'assets/trip-hotel-noble.png',
    rating: 4.9, basePrice: 34652, offset: [0.0043, -0.002],
    pinOffset: [30, 25],
    breakfast: true, nearMetro: true, freeCancellation: true,
  },
  {
    id: 'golf', name: 'АК Барс Гольф Резорт 5★', image: 'assets/trip-hotel-golf.png',
    rating: 4.7, basePrice: 30545, offset: [-0.038, -0.024],
    breakfast: true, nearMetro: false, freeCancellation: true,
  },
  {
    id: 'luciano', name: 'Luciano 5★', image: 'assets/trip-hotel-luciano.png',
    rating: 4.8, basePrice: 76800, offset: [-0.011, -0.001],
    pinOffset: [-24, -18],
    breakfast: true, nearMetro: true, freeCancellation: false,
  },
  {
    id: 'volga', name: 'Волга Парк 4★', image: 'assets/trip-hotel-volga.jpg',
    rating: 4.6, basePrice: 34880, offset: [0.0105, 0.008],
    breakfast: true, nearMetro: false, freeCancellation: true,
  },
  {
    id: 'kremlin', name: 'Кремлёвский Двор 4★', image: 'assets/trip-hotel-kremlin.jpg',
    rating: 4.8, basePrice: 38900, offset: [-0.015, -0.016],
    breakfast: true, nearMetro: true, freeCancellation: false,
  },
];

const hotelFareFormat = new Intl.NumberFormat('ru-RU');
const hotelDateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const hotelNightRules = new Intl.PluralRules('ru');

function formatHotelPrice(price) {
  return `${hotelFareFormat.format(price)} ₽`;
}

function formatHotelNights(nights) {
  const noun = { one: 'ночь', few: 'ночи', many: 'ночей' }[hotelNightRules.select(nights)];
  return `${nights} ${noun}`;
}

function formatHotelDistance(metres) {
  return metres < 1000 ? `${Math.round(metres / 10) * 10} м` : `${hotelFareFormat.format(Math.round(metres / 100) / 10)} км`;
}

function formatHotelMeta(offer) {
  const rating = hotelFareFormat.format(offer.rating);
  return offer.distance == null ? rating : `${rating} · ${formatHotelDistance(offer.distance)} до места встречи`;
}

function createTripHotelListItem(template, offer, price, rate) {
  const item = template.content.firstElementChild.cloneNode(true);
  item.querySelector('img').src = offer.image;
  item.querySelector('.trip-hotels__card-name').textContent = offer.name;
  item.querySelector('.trip-hotels__card-meta').textContent = formatHotelMeta(offer);
  item.querySelector('.trip-hotels__price').textContent = formatHotelPrice(price);
  item.querySelector('.trip-hotels__rate').textContent = rate;
  return item;
}

function hotelNights([start, end]) {
  return Math.max(1, Math.round((end - start) / 86400000));
}

function hotelStayPrice(basePrice, nights) {
  return Math.round(basePrice * nights / 8);
}

function nearestMeetingDistance(coordinates, places) {
  const [lon, lat] = coordinates;
  const distances = places.map(place => {
    const [placeLon, placeLat] = place.coordinates;
    return Math.hypot((lon - placeLon) * 62600, (lat - placeLat) * 111000);
  });
  return Math.min(...distances);
}

function getTripHotelResultsScroll(section) {
  return section.querySelector(section.dataset.view === 'map' ? '.trip-hotels__scroll' : '.trip-hotels__sheet');
}

function setupTripHotelResults(section, { reduceMotion, locationsButton, onOpen }) {
  const map = setupMeetingMap(section, reduceMotion);
  const mapSurface = section.querySelector('.trip-meetings__map');
  const sheet = section.querySelector('.trip-hotels__sheet');
  const toggle = section.querySelector('.trip-hotels__toggle');
  const listButton = section.querySelector('.trip-hotels__view');
  const preview = section.querySelector('.trip-hotels__preview');
  const mapButton = preview.querySelector('button');
  const list = section.querySelector('.trip-hotels__list');
  const template = section.querySelector('template');
  const empty = section.querySelector('.trip-hotels__empty');
  const locationsCount = locationsButton.querySelector('.trip-hotels__locations-count');
  const filters = [...section.querySelectorAll('[data-hotel-filter]')];
  const distanceFilter = section.querySelector('[data-hotel-filter="nearMeeting"]');
  let places = [];
  let offers = [];
  let visibleOffers = [];
  let replacementSource;
  let dates;
  let markers = [];
  let newSearch = false;
  let listPosition = 0;
  let swipe;
  let suppressClick = false;

  function showMap() {
    if (section.dataset.view !== 'map') return;
    map.show();
    if (!newSearch) return;
    newSearch = false;
    renderMarkers();
    map.fitResults([...offers, ...places].map(item => item.coordinates));
  }

  function setView(view) {
    if (section.dataset.view === view) return;
    const showPrices = view === 'map';
    if (showPrices) listPosition = sheet.scrollTop;
    section.dataset.view = view;
    mapSurface.hidden = !showPrices;
    toggle.hidden = !showPrices;
    listButton.hidden = !showPrices;
    preview.hidden = showPrices;
    getTripHotelResultsScroll(section).scrollTop = showPrices ? 0 : listPosition;
    showMap();
  }

  function showListFromMap() {
    setView('list');
    mapButton.focus({ preventScroll: true });
  }

  sheet.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    if (section.dataset.view !== 'map') return;
    swipe = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    event.target.setPointerCapture(event.pointerId);
  });

  sheet.addEventListener('pointermove', event => {
    if (swipe?.pointerId !== event.pointerId) return;
    const delta = swipe.y - event.clientY;
    if (!swipe.dragging) {
      const horizontal = Math.abs(event.clientX - swipe.x);
      if (Math.abs(delta) < section.clientWidth / 48 || Math.abs(delta) <= horizontal) return;
      swipe.dragging = true;
      section.setAttribute('data-dragging', '');
      sheet.setPointerCapture(event.pointerId);
    }
    sheet.style.setProperty('--hotel-sheet-drag', `${delta}px`);
  });

  function finishSwipe(event) {
    if (swipe?.pointerId !== event.pointerId) return;
    const delta = swipe.y - event.clientY;
    const horizontal = event.clientX - swipe.x;
    suppressClick = swipe.dragging || Math.hypot(delta, horizontal) >= section.clientWidth / 48;
    if (event.type === 'pointerup' && swipe.dragging && delta >= section.clientWidth / 12) {
      showListFromMap();
    }
    swipe = undefined;
    section.removeAttribute('data-dragging');
    sheet.style.removeProperty('--hotel-sheet-drag');
  }

  sheet.addEventListener('pointerup', finishSwipe);
  sheet.addEventListener('pointercancel', finishSwipe);
  sheet.addEventListener('lostpointercapture', event => {
    if (event.target === sheet) finishSwipe(event);
  });
  sheet.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    event.stopPropagation();
  }, true);
  toggle.addEventListener('click', event => {
    if (event.detail === 0) showListFromMap();
  });
  listButton.addEventListener('click', showListFromMap);
  mapButton.addEventListener('click', () => {
    setView('map');
    listButton.focus({ preventScroll: true });
  });

  function renderMarkers() {
    markers.forEach(marker => marker.remove());
    markers = [];
    for (const [index, place] of places.entries()) {
      const pin = document.createElement('span');
      pin.className = 'trip-meetings__marker trip-hotels__meeting-pin';
      pin.textContent = String(index + 1);
      pin.setAttribute('role', 'img');
      pin.setAttribute('aria-label', `Место встречи ${index + 1}, ${place.address}`);
      const marker = map.addMarker(pin, place.coordinates);
      if (marker) markers.push(marker);
    }
    const scale = mapSurface.clientWidth / 375;
    for (const offer of visibleOffers) {
      const pin = document.createElement('button');
      pin.className = 'trip-hotels__pin';
      pin.type = 'button';
      pin.textContent = formatHotelPrice(offer.price);
      pin.setAttribute('aria-label', `${offer.name}, ${pin.textContent}`);
      pin.addEventListener('click', () => onOpen(offer, dates, pin));
      const offset = offer.pinOffset?.map(value => value * scale);
      const marker = map.addMarker(pin, offer.coordinates, offset);
      if (marker) markers.push(marker);
    }
  }

  function renderList() {
    const selected = filters.filter(filter => !filter.hidden && filter.getAttribute('aria-pressed') === 'true');
    visibleOffers = offers.filter(offer => offer.id !== replacementSource?.id
      && selected.every(filter => offer[filter.dataset.hotelFilter]));
    const fareNote = `за ${formatHotelNights(hotelNights(dates))} · с завтраком`;
    list.replaceChildren(...visibleOffers.map(offer => {
      const item = createTripHotelListItem(template, offer, offer.price, fareNote);
      const card = item.querySelector('button');
      card.addEventListener('click', () => onOpen(offer, dates, card));
      return item;
    }));
    empty.hidden = visibleOffers.length > 0;
  }

  for (const filter of filters) {
    filter.addEventListener('click', () => {
      filter.setAttribute('aria-pressed', String(filter.getAttribute('aria-pressed') !== 'true'));
      renderList();
      if (section.dataset.view === 'map') renderMarkers();
    });
  }

  function applyPlaces(meetingPlaces) {
    places = meetingPlaces;
    const hasMeetings = places.length > 0;
    locationsCount.hidden = !hasMeetings;
    locationsCount.textContent = hasMeetings ? String(places.length) : '';
    locationsButton.setAttribute('aria-label', hasMeetings ? `Изменить места встреч, выбрано ${places.length}` : 'Указать места встреч');
    distanceFilter.hidden = !hasMeetings;
    const lon = 49.122;
    const lat = 55.7885;
    const nights = hotelNights(dates);
    offers = tripHotelOffers.map(offer => {
      const coordinates = [lon + offer.offset[0], lat + offer.offset[1]];
      const distance = hasMeetings ? nearestMeetingDistance(coordinates, places) : null;
      return {
        ...offer,
        price: hotelStayPrice(offer.basePrice, nights),
        coordinates,
        distance,
        nearMeeting: distance != null && distance <= 3000,
      };
    });
    renderList();
    listPosition = 0;
    getTripHotelResultsScroll(section).scrollTop = 0;
    newSearch = true;
  }

  return {
    prepare(dateRange) {
      dates = dateRange;
      replacementSource = null;
      for (const filter of filters) {
        filter.setAttribute('aria-pressed', String(filter.dataset.hotelFilter === 'breakfast'));
      }
      setView('list');
      applyPlaces([]);
    },
    applyPlaces,
    showMap,
    showAlternatives(offer) {
      replacementSource = offer;
      if (offer) {
        setView('list');
        sheet.scrollTop = 0;
      }
      renderList();
      newSearch = true;
    },
    recheck({ offer, room, price, period }) {
      const alternatives = offers.filter(candidate => candidate !== offer);
      // The demo budget fits the original quote and at least one other property.
      const limit = Math.max(price, Math.min(...alternatives.map(candidate => candidate.price)));
      const nearest = alternatives.filter(candidate => candidate.price <= limit)
        .sort((first, second) => places.length ? first.distance - second.distance : first.price - second.price)[0];
      return {
        limit,
        current: { offer, room, period, price: 70000 },
        replacement: { offer: nearest, room: 'Стандарт · 1 гость', period, price: nearest.price },
      };
    },
    copyTo(flow) {
      if (section.dataset.view === 'map') map.copyTo(flow, '.trip-hotels');
    },
  };
}

function setupTripHotelDetail(section, reduceMotion, onConfirm) {
  const interior = 'assets/trip-hotel-interiors.png';
  const photos = [
    ['room', 'Номер'], ['lobby', 'Лобби'], ['breakfast', 'Завтрак'], ['restaurant', 'Ресторан'],
  ];
  const cover = section.querySelector('[data-hotel-cover]');
  const thumbnails = section.querySelector('[data-hotel-thumbnails]');
  const rooms = section.querySelector('.trip-hotel-detail__rooms');
  const roomTemplate = section.querySelector('.trip-hotel-detail__room-template');
  const footer = section.querySelector('.trip-hotel-detail__footer');
  const confirm = footer.querySelector('button');
  const roomSelections = new WeakMap();
  const scroll = section.querySelector('.trip-hotel-detail__scroll');
  const tabList = section.querySelector('[role="tablist"]');
  const tabs = [...tabList.querySelectorAll('[role="tab"]')];
  const summary = section.querySelector('[data-hotel-summary]');
  const about = section.querySelector('#trip-hotel-about');
  const amenities = section.querySelector('.trip-hotel-detail__amenities');
  const reviews = section.querySelector('.trip-hotel-detail__reviews');
  const reviewTemplate = section.querySelector('.trip-hotel-detail__review-template');
  const setText = (selector, value) => { section.querySelector(selector).textContent = value; };

  function selectTab(selected) {
    tabs.forEach(tab => {
      const active = tab === selected;
      tab.tabIndex = active ? 0 : -1;
      tab.setAttribute('aria-selected', String(active));
      section.querySelector(`#${tab.getAttribute('aria-controls')}`).hidden = !active;
    });
  }

  function activateTab(tab) {
    selectTab(tab);
    const top = scroll.scrollTop + tabList.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
    scroll.scrollTo({ top, behavior: reduceMotion.matches ? 'instant' : 'smooth' });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', event => {
      const direction = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!direction) return;
      event.preventDefault();
      const next = tabs[(index + direction + tabs.length) % tabs.length];
      activateTab(next);
      next.focus({ preventScroll: true });
    });
  });

  function showPhoto(target, source, name, crop) {
    const image = target.querySelector('img');
    image.src = source;
    image.alt = name;
    if (crop) target.dataset.crop = crop;
    else target.removeAttribute('data-crop');
  }

  function setupGallery(offer) {
    showPhoto(cover, offer.image, offer.name);
    const controls = [];
    let expanded = false;
    let displayed;
    function render() {
      thumbnails.replaceChildren(...photos.slice(0, expanded ? 4 : 3).map(([crop, name], index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.append(document.createElement('img'));
        showPhoto(button, interior, name, crop);
        button.setAttribute('aria-pressed', String(displayed === crop));
        controls[index] = button;
        if (index === 2 && !expanded) {
          const overlay = document.createElement('span');
          overlay.className = 'trip-hotel-detail__more-photos';
          overlay.textContent = '+20';
          overlay.setAttribute('aria-hidden', 'true');
          button.setAttribute('aria-label', 'Показать остальные фотографии');
          button.append(overlay);
          button.addEventListener('click', () => {
            expanded = true;
            render();
            controls[index].focus({ preventScroll: true });
          });
        } else {
          button.addEventListener('click', () => {
            displayed = displayed === crop ? undefined : crop;
            showPhoto(cover, displayed ? interior : offer.image, displayed ? name : offer.name, displayed);
            controls.forEach((control, index) => control.setAttribute('aria-pressed', String(photos[index][0] === displayed)));
          });
        }
        return button;
      }));
    }
    render();
  }

  function setupRoomPhotos(photo, variants, source) {
    showPhoto(photo, source, variants[0][1], variants[0][0]);
    if (variants.length === 1) return;

    const controls = photo.querySelector('.trip-hotel-detail__photo-dots');
    controls.hidden = false;
    const buttons = variants.map(([crop, name], index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', name);
      dot.setAttribute('aria-pressed', String(index === 0));
      dot.addEventListener('click', () => {
        showPhoto(photo, source, name, crop);
        buttons.forEach(button => button.setAttribute('aria-pressed', String(button === dot)));
      });
      return dot;
    });
    controls.append(...buttons);
  }

  function renderRooms(offer, nightCount, cutoff) {
    const upgrade = tripHotelRoomUpgrades[offer.id];
    const options = [
      { id: 'standard', name: 'Стандарт', basePrice: offer.basePrice, area: 24,
        bed: 'двуспальная кровать', photoSource: interior, photos },
      { ...upgrade, id: 'superior', name: 'Улучшенный', bed: 'кровать king-size',
        photoSource: 'assets/trip-hotel-superior-rooms.jpg' },
    ];
    const period = `за ${formatHotelNights(nightCount)}`;
    const cutoffDate = hotelDateFormat.format(cutoff);
    footer.hidden = true;
    confirm.disabled = true;
    confirm.onclick = null;

    const cards = options.map(option => {
      const card = roomTemplate.content.firstElementChild.cloneNode(true);
      const name = card.querySelector('[data-room-name]');
      const button = card.querySelector('button.trip-hotel-detail__choose-room');
      const price = hotelStayPrice(option.basePrice, nightCount);
      const cancellationFee = formatHotelPrice(hotelStayPrice(option.basePrice, 1));
      name.id = `trip-hotel-room-${option.id}`;
      name.textContent = `${option.name} · 1 гость`;
      button.setAttribute('aria-describedby', name.id);
      card.querySelector('[data-room-size]').textContent = `${option.area} м² · ${option.bed}`;
      card.querySelector('[data-room-cancellation-title]').textContent = offer.freeCancellation
        ? 'Бесплатная отмена' : 'Отмена со штрафом';
      card.querySelector('[data-room-cancellation]').textContent = offer.freeCancellation
        ? `До ${cutoffDate}, 18:00 по Казани. Позже — штраф ${cancellationFee}`
        : `Штраф при отмене — ${cancellationFee}`;
      card.querySelector('[data-room-price]').textContent = formatHotelPrice(price);
      card.querySelector('[data-room-nights]').textContent = period;
      setupRoomPhotos(card.querySelector('[data-hotel-room-photo]'), option.photos, option.photoSource);
      return { card, button, option, price };
    });
    rooms.replaceChildren(...cards.map(entry => entry.card));

    function selectRoom(chosen) {
      roomSelections.set(offer, chosen.option.id);
      for (const entry of cards) {
        const selected = entry === chosen;
        entry.card.toggleAttribute('data-selected', selected);
        entry.button.setAttribute('aria-pressed', String(selected));
        entry.button.querySelector('img').hidden = !selected;
        entry.button.querySelector('span').textContent = selected ? 'Выбран' : 'Выбрать этот номер';
      }
      const room = `${chosen.option.name} · 1 гость`;
      footer.hidden = false;
      confirm.disabled = false;
      confirm.onclick = () => onConfirm({ offer, room, price: chosen.price, period }, confirm);
    }

    for (const entry of cards) {
      entry.button.addEventListener('click', () => {
        selectRoom(entry);
        const overlap = entry.button.getBoundingClientRect().bottom - footer.getBoundingClientRect().top;
        if (overlap > 0) {
          const gap = parseFloat(getComputedStyle(scroll).paddingInlineStart);
          scroll.scrollBy({ top: overlap + gap, behavior: reduceMotion.matches ? 'instant' : 'smooth' });
        }
      });
    }
    const previouslySelected = cards.find(entry => entry.option.id === roomSelections.get(offer));
    if (previouslySelected) selectRoom(previouslySelected);
  }

  function renderHotelContent(offerId) {
    const content = tripHotelContent[offerId];
    about.replaceChildren(...content.about.map(text => {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      return paragraph;
    }));
    amenities.replaceChildren(...content.amenities.map(text => {
      const item = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = text;
      item.append(label);
      return item;
    }));
    reviews.replaceChildren(...content.reviews.map(review => {
      const card = reviewTemplate.content.firstElementChild.cloneNode(true);
      const { name, team } = tripHotelReviewers[review.author];
      card.querySelector('.trip-hotel-review__avatar').dataset.reviewer = review.author;
      card.querySelector('[data-review-author]').textContent = name;
      card.querySelector('[data-review-team]').textContent = team;
      card.querySelector('[data-review-score]').textContent = `${hotelFareFormat.format(review.score)} / 5`;
      card.querySelector('[data-review-liked]').textContent = review.liked;
      card.querySelector('[data-review-disliked]').textContent = review.disliked;
      return card;
    }));
  }

  return (offer, dates) => {
    const [start, end] = dates;
    const nightCount = hotelNights(dates);
    const nights = formatHotelNights(nightCount);
    const period = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()
      ? `${start.getDate()}–${hotelDateFormat.format(end)}`
      : `${hotelDateFormat.format(start)} — ${hotelDateFormat.format(end)}`;
    const cutoff = new Date(start);
    cutoff.setDate(cutoff.getDate() - 1);
    setText('#trip-hotel-title', offer.name);
    setText('[data-hotel-rating]', offer.rating);
    summary.textContent = `${period} · ${nights} · 1 гость`;
    if (offer.distance != null) {
      const distanceNote = document.createElement('span');
      distanceNote.textContent = `${formatHotelDistance(offer.distance)} до места встречи`;
      summary.append(' · ', distanceNote);
    }
    renderRooms(offer, nightCount, cutoff);
    renderHotelContent(offer.id);
    setupGallery(offer);
    selectTab(tabs[0]);
  };
}
