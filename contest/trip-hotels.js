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

function hotelNights([start, end]) {
  return Math.max(1, Math.round((end - start) / 86400000));
}

function nearestMeetingDistance(coordinates, places) {
  const [lon, lat] = coordinates;
  const distances = places.map(place => {
    const [placeLon, placeLat] = place.coordinates;
    return Math.hypot((lon - placeLon) * 62600, (lat - placeLat) * 111000);
  });
  return Math.min(...distances);
}

function setupTripHotelResults(section, { reduceMotion, onOpen }) {
  const map = setupMeetingMap(section, reduceMotion);
  const mapSurface = section.querySelector('.trip-meetings__map');
  const sheet = section.querySelector('.trip-hotels__sheet');
  const sheetHeader = sheet.querySelector('.trip-hotels__sheet-header');
  const toggle = section.querySelector('.trip-hotels__toggle');
  const list = section.querySelector('.trip-hotels__list');
  const scroll = section.querySelector('.trip-hotels__scroll');
  const template = section.querySelector('template');
  const empty = section.querySelector('.trip-hotels__empty');
  const filters = [...section.querySelectorAll('[data-hotel-filter]')];
  let places = [];
  let offers = [];
  let visibleOffers = [];
  let dates;
  let markers = [];
  let newSearch = false;
  let swipe;
  let suppressClick = false;

  function setExpanded(expanded) {
    section.toggleAttribute('data-expanded', expanded);
    mapSurface.inert = expanded;
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.setAttribute('aria-label', expanded ? 'Свернуть список отелей' : 'Развернуть список отелей');
  }

  sheet.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    if (section.hasAttribute('data-expanded') && !sheetHeader.contains(event.target)) return;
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
    if (event.type === 'pointerup' && swipe.dragging && Math.abs(delta) >= section.clientWidth / 12) {
      setExpanded(delta > 0);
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
    if (section.hasAttribute('data-expanded')) setExpanded(false);
    else if (event.detail === 0) setExpanded(true);
  });

  function renderMarkers() {
    markers.forEach(marker => marker.remove());
    markers = [];
    for (const [index, place] of places.entries()) {
      const pin = document.createElement('span');
      pin.className = 'trip-hotels__meeting-pin';
      pin.setAttribute('aria-label', `Место встречи ${index + 1}, ${place.address}`);
      const icon = document.createElement('img');
      icon.src = 'assets/trip-hotel-location.svg';
      icon.alt = '';
      pin.append(icon);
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
    const selected = filters.filter(filter => filter.getAttribute('aria-pressed') === 'true');
    visibleOffers = offers.filter(offer => selected.every(filter => offer[filter.dataset.hotelFilter]));
    const fareNote = `за ${formatHotelNights(hotelNights(dates))} · с завтраком`;
    list.replaceChildren(...visibleOffers.map(offer => {
      const item = template.content.firstElementChild.cloneNode(true);
      const card = item.querySelector('button');
      card.querySelector('img').src = offer.image;
      card.querySelector('.trip-hotels__card-name').textContent = offer.name;
      const meta = card.querySelector('.trip-hotels__card-meta');
      meta.textContent = `${String(offer.rating).replace('.', ',')} · ${formatHotelDistance(offer.distance)}`;
      const suffix = document.createElement('span');
      suffix.className = 'trip-hotels__distance-suffix';
      suffix.textContent = ' до места встречи';
      meta.append(suffix);
      card.querySelector('.trip-hotels__price').textContent = formatHotelPrice(offer.price);
      card.querySelector('.trip-hotels__rate').textContent = fareNote;
      card.addEventListener('click', () => onOpen(offer, dates, card));
      return item;
    }));
    empty.hidden = visibleOffers.length > 0;
  }

  for (const filter of filters) {
    filter.addEventListener('click', () => {
      filter.setAttribute('aria-pressed', String(filter.getAttribute('aria-pressed') !== 'true'));
      renderList();
      renderMarkers();
    });
  }

  return {
    prepare(dateRange, meetingPlaces) {
      dates = dateRange;
      places = meetingPlaces;
      const [lon, lat] = places[0].coordinates;
      const nights = hotelNights(dates);
      offers = tripHotelOffers.map(offer => {
        const coordinates = [lon + offer.offset[0], lat + offer.offset[1]];
        const distance = nearestMeetingDistance(coordinates, places);
        return {
          ...offer,
          price: Math.round(offer.basePrice * nights / 8),
          coordinates,
          distance,
          nearMeeting: distance <= 3000,
        };
      });
      for (const filter of filters) {
        filter.setAttribute('aria-pressed', String(filter.dataset.hotelFilter === 'breakfast'));
      }
      setExpanded(false);
      renderList();
      scroll.scrollTop = 0;
      newSearch = true;
    },
    showMap() {
      map.show();
      if (!newSearch) return;
      newSearch = false;
      renderMarkers();
      map.fitResults([...places.map(place => place.coordinates), ...offers.map(offer => offer.coordinates)]);
    },
    copyTo(flow) {
      map.copyTo(flow, '.trip-hotels');
    },
  };
}

function setupTripHotelDetail(section, reduceMotion) {
  const interior = 'assets/trip-hotel-interiors.png';
  const photos = [
    ['room', 'Номер'], ['lobby', 'Лобби'], ['breakfast', 'Завтрак'], ['restaurant', 'Ресторан'],
  ];
  const cover = section.querySelector('[data-hotel-cover]');
  const thumbnails = section.querySelector('[data-hotel-thumbnails]');
  const room = section.querySelector('[data-hotel-room-photo]');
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

  const photoButtons = photos.map(([crop, name]) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', name);
    dot.addEventListener('click', () => {
      showPhoto(room, interior, name, crop);
      photoButtons.forEach(button => button.setAttribute('aria-pressed', String(button === dot)));
    });
    return dot;
  });
  room.querySelector('.trip-hotel-detail__photo-dots').append(...photoButtons);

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
    const nights = formatHotelNights(hotelNights(dates));
    const period = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()
      ? `${start.getDate()}–${hotelDateFormat.format(end)}`
      : `${hotelDateFormat.format(start)} — ${hotelDateFormat.format(end)}`;
    const cutoff = new Date(start);
    cutoff.setDate(cutoff.getDate() - 1);
    const distance = formatHotelDistance(offer.distance);
    setText('#trip-hotel-title', offer.name);
    setText('[data-hotel-rating]', offer.rating);
    const distanceNote = document.createElement('span');
    distanceNote.textContent = `${distance} до места встречи`;
    summary.replaceChildren(`${period} · ${nights} · 1 гость · `, distanceNote);
    setText('[data-hotel-price]', formatHotelPrice(offer.price));
    setText('[data-hotel-rate]', `за ${nights} · завтрак включён`);
    const cancellationFee = formatHotelPrice(Math.round(offer.basePrice / 8));
    setText('[data-hotel-cancellation-title]', offer.freeCancellation ? 'Бесплатная отмена' : 'Отмена со штрафом');
    setText('[data-hotel-cancellation]', offer.freeCancellation
      ? `До ${hotelDateFormat.format(cutoff)}, 18:00 по Казани. Позже — штраф ${cancellationFee}`
      : `Штраф при отмене — ${cancellationFee}`);
    renderHotelContent(offer.id);
    setupGallery(offer);
    photoButtons[0].click();
    selectTab(tabs[0]);
  };
}
