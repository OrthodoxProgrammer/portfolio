const screen = document.querySelector('.trip-screen');
const flow = screen.querySelector('.trip-flow');
const backButton = screen.querySelector('.trip-back');
const title = screen.querySelector('.trip-title h1');
const routeLabel = screen.querySelector('.trip-title p');
const continueButton = screen.querySelector('.trip-continue');
const footer = screen.querySelector('.trip-footer');
const lettersKeyboard = screen.querySelector('.trip-keyboard--letters');
const cityStep = getTripStep('city', lettersKeyboard);
const datesStep = getTripStep('dates', screen.querySelector('.trip-keyboard--numeric'));
const dateDisplay = datesStep.field.querySelector('.trip-dates__display');
const dateCharacters = Array.from(tripDateMask, character => {
  const cell = document.createElement('span');
  cell.textContent = character;
  dateDisplay.append(cell);
  return cell;
});
const detailsStep = getTripStep('details', lettersKeyboard, '.trip-details__custom-purpose');
const ticketsStep = { name: 'tickets', section: screen.querySelector('[data-trip-step="tickets"]') };
const returnTicketsStep = { name: 'return-tickets', section: createReturnTicketList(ticketsStep.section) };
const meetingsSection = screen.querySelector('[data-trip-step="meetings"]');
const meetingsStep = {
  name: 'meetings', section: meetingsSection, keyboard: lettersKeyboard,
  field: meetingsSection.querySelector('.trip-meetings__panel'),
};
const hotelsStep = { name: 'hotels', section: screen.querySelector('[data-trip-step="hotels"]'), previous: meetingsStep };
const hotelDetailStep = {
  name: 'hotel-detail', section: screen.querySelector('[data-trip-step="hotel-detail"]'), previous: hotelsStep,
};
const recheckStep = {
  name: 'recheck', section: screen.querySelector('[data-trip-step="recheck"]'), previous: hotelDetailStep,
};
hotelDetailStep.scroll = hotelDetailStep.section.querySelector('.trip-hotel-detail__scroll');
recheckStep.scroll = recheckStep.section.querySelector('.trip-recheck__content');
const ticketDetailSection = screen.querySelector('[data-trip-step="ticket-detail"]');
const ticketTotal = footer.querySelector('.trip-ticket-detail__total');
const departureDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const ticketDetailStep = getTicketDetailStep(ticketsStep, ticketDetailSection, ticketTotal);
const returnTicketDetailStep = getTicketDetailStep(returnTicketsStep, ticketDetailSection.cloneNode(true), ticketTotal.cloneNode(true));
const ticketLoading = screen.querySelector('.trip-loading');
const loadingMessage = ticketLoading.querySelector('.trip-loading__message');
const loadingSpot = ticketLoading.querySelector('.trip-loading__spot');
const loadingSweep = ticketLoading.querySelector('.trip-loading__sweep');
const continueLabels = {
  details: 'Перейти к оформлению',
  tickets: 'Доберусь самостоятельно',
  'ticket-detail': 'Выбрать этот рейс',
};
const cityDust = createFieldDust(cityStep.field.querySelector('.trip-field__dust'), cityStep.input);
const dateDust = createFieldDust(datesStep.field.querySelector('.trip-field__dust'), datesStep.input);
const presetCities = cityStep.section.querySelector('.trip-suggestions--cities');
const cityResults = cityStep.section.querySelector('.trip-city__results');
const citySuggestionStatus = cityStep.section.querySelector('.trip-city__suggestion-status');
const dateError = datesStep.section.querySelector('.trip-dates-error');
const calendarTrigger = datesStep.section.querySelector('.trip-calendar-trigger');
const characterKeys = [...lettersKeyboard.querySelectorAll('.trip-keyboard__keys button:not([data-action])')];
const shiftKey = lettersKeyboard.querySelector('[data-action="shift"]');
const layoutKey = lettersKeyboard.querySelector('[data-action="numbers"]');
const emojiKey = lettersKeyboard.querySelector('[data-action="emoji"]');
const graphemes = new Intl.Segmenter('ru', { granularity: 'grapheme' });
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const meetings = setupTripMeetings(meetingsSection, {
  onEdit(input) {
    meetingsStep.input = input;
    shifted = !input.value;
    renderKeyboard();
    openKeyboard();
  },
  onSelect: closeKeyboard,
  reduceMotion,
});
const renderHotelDetail = setupTripHotelDetail(hotelDetailStep.section, reduceMotion, confirmHotel);
const hotels = setupTripHotelResults(hotelsStep.section, {
  reduceMotion,
  onOpen(offer, dates, opener) {
    if (activeStep !== hotelsStep || routeAnimation || flow.inert) return;
    hotelsStep.opener = opener;
    renderHotelDetail(offer, dates);
    showStep(hotelDetailStep);
  },
});

const layouts = {
  letters: characterKeys.map(key => key.textContent),
  numbers: Array.from('1234567890–-/:;()₽&@«».,?!\'"+*='),
  symbols: Array.from('[]{}#%^*+=_\\|~<>€£¥§•°.,?!\'"–—…'),
  emoji: [
    '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🙂', '🙃', '😉', '😊',
    '😍', '😎', '🤔', '😴', '😮', '😢', '😭', '😤', '👍', '👏', '🙌',
    '❤️', '✨', '🎉', '🔥', '🚀', '🌍', '✈️', '🏠', '📍',
  ],
};

let layout = 'letters';
let shifted = true;
let activeStep = cityStep;
let routeAnimation = null;
let pressedPointer = null;
let calendarRange = null;
let calendarAdvanceTimer;
let mountedTicketDetail = ticketDetailStep;
let pendingHotelReplacement;
let choosingOtherHotel = false;

function createReturnTicketList(outboundList) {
  const section = outboundList.cloneNode(true);
  section.dataset.tripStep = 'return-tickets';
  for (const element of section.querySelectorAll('[id]')) element.id += '-return';
  for (const element of [section, ...section.querySelectorAll('[aria-labelledby]')]) {
    element.setAttribute('aria-labelledby', `${element.getAttribute('aria-labelledby')}-return`);
  }
  section.querySelector('h2').textContent = 'Билет обратно';

  const flights = {
    aeroflot: { departure: '08:10', arrival: '09:40', airport: 'SVO', label: 'Рейс Аэрофлота' },
    s7: { departure: '10:45', arrival: '12:15', airport: 'DME', label: 'Рейс S7' },
  };
  for (const button of section.querySelectorAll('button[data-ticket]')) {
    const card = button.closest('.trip-ticket');
    const stops = card.querySelector('.trip-ticket__stops');
    if (button.dataset.train) {
      stops.lastElementChild.textContent = 'Новоясеневская';
      continue;
    }
    const { departure, arrival, airport, label } = flights[button.dataset.ticket];
    const [departureTime, arrivalTime] = card.querySelectorAll('time');
    departureTime.textContent = departureTime.dateTime = departure;
    arrivalTime.textContent = arrivalTime.dateTime = arrival;
    button.setAttribute('aria-label', `${label} в ${departure}`);
    stops.lastElementChild.textContent = airport;
    card.querySelector('.trip-ticket__duration').firstChild.replaceWith('1,5 часа ');
    card.querySelector('.trip-ticket__price').textContent = '5 737 ₽';
    card.querySelector('.trip-ticket__badge').textContent = 'Самый быстрый';
  }
  outboundList.after(section);
  return section;
}

function getTicketDetailStep(list, section, total) {
  const step = { name: 'ticket-detail', list, section, total };
  step.render = createTripTicketDetail(section, total, departureDate, () => {
    footer.hidden = false;
    updateContinue();
  });
  return step;
}

function getTripStep(name, keyboard, fieldSelector = '.trip-field') {
  const section = screen.querySelector(`[data-trip-step="${name}"]`);
  const field = section.querySelector(fieldSelector);
  return {
    name, section, field, keyboard,
    input: field.querySelector('input, textarea'),
    caret: field.querySelector('.trip-field__caret'),
    clear: field.querySelector('.trip-field__clear'),
    measurement: field.querySelector('.trip-field__measure'),
  };
}

function renderKeyboard() {
  lettersKeyboard.dataset.layout = layout;
  characterKeys.forEach((key, index) => {
    const character = layouts[layout][index];
    key.textContent = layout === 'letters' && !shifted ? character.toLowerCase() : character;
  });

  shiftKey.disabled = layout === 'emoji';
  shiftKey.querySelector('span').textContent = layout === 'symbols' ? '123' : '#+=';
  shiftKey.setAttribute('aria-label', {
    letters: 'Заглавные буквы',
    numbers: 'Другие символы',
    symbols: 'Цифры',
    emoji: 'Заглавные буквы',
  }[layout]);
  if (layout === 'letters') {
    shiftKey.setAttribute('aria-pressed', String(shifted));
  } else {
    shiftKey.removeAttribute('aria-pressed');
  }

  layoutKey.textContent = layout === 'letters' ? '123' : 'АБВ';
  layoutKey.setAttribute('aria-label', layout === 'letters' ? 'Цифры' : 'Русские буквы');
  emojiKey.setAttribute('aria-pressed', String(layout === 'emoji'));
}

function updateCaret() {
  const { field, input, caret, measurement } = activeStep;
  if (!caret) return;
  const { value, selectionStart, selectionEnd } = input;
  caret.hidden = selectionStart !== selectionEnd;

  if (activeStep === datesStep) {
    dateCharacters.forEach((cell, index) => {
      cell.toggleAttribute('data-selected', index >= selectionStart && index < selectionEnd);
    });
    const next = dateCharacters[selectionEnd];
    const edge = next ? next.getBoundingClientRect().left : dateCharacters.at(-1).getBoundingClientRect().right;
    field.style.setProperty('--caret-position', `${edge - field.getBoundingClientRect().left}px`);
    return;
  }

  if (!value) {
    field.style.removeProperty('--caret-position');
    return;
  }

  measurement.textContent = value;
  const padding = parseFloat(getComputedStyle(input).paddingInlineStart);
  const width = input.getBoundingClientRect().width - 2 * padding;
  const textWidth = measurement.getBoundingClientRect().width;
  const prefix = document.createRange();
  prefix.setStart(measurement.firstChild, 0);
  prefix.setEnd(measurement.firstChild, selectionEnd);
  const offset = Math.max(0, (width - textWidth) / 2);
  const left = offset + prefix.getBoundingClientRect().width - input.scrollLeft;
  field.style.setProperty('--caret-position', `${padding + Math.max(0, Math.min(left, width))}px`);
}

function openKeyboard() {
  cityDust.stop();
  activeStep.keyboard.inert = false;
  screen.setAttribute('data-keyboard-open', '');
  updateCaret();
}

function closeKeyboard() {
  screen.removeAttribute('data-keyboard-open');
  if (activeStep.keyboard) activeStep.keyboard.inert = true;
  if (activeStep === meetingsStep) meetings.endEditing();
  activeStep.input?.blur();
}

function isKeyboardTarget(target) {
  return activeStep.field?.contains(target) || activeStep.keyboard?.contains(target)
    || (activeStep === cityStep && (presetCities.contains(target) || cityResults.contains(target)));
}

function replaceFieldText(input, text, start, end, inputType, caret) {
  input.setRangeText(text, start, end, 'end');
  if (caret !== undefined) input.setSelectionRange(caret, caret);
  input.dispatchEvent(new InputEvent('input', {
    bubbles: true,
    data: text || null,
    inputType,
  }));
}

function editDates(text, inputType, direction) {
  const { input } = datesStep;
  const edit = getTripDateEdit(input, text, direction);
  if (!edit) return;
  if (edit.value === input.value) {
    input.setSelectionRange(edit.caret, edit.caret);
    return;
  }
  replaceFieldText(input, edit.value, 0, input.value.length, inputType, edit.caret);
}

function renderDates() {
  const value = datesStep.input.value || tripDateMask;
  dateCharacters.forEach((cell, index) => {
    cell.textContent = value[index];
  });
}

function editField(text, deleting = false) {
  const { input } = activeStep;
  const { value, selectionStart, selectionEnd } = input;
  let start = selectionStart;
  if (deleting && start === selectionEnd) {
    if (start === 0) return;
    start = graphemes.segment(value.slice(0, start)).containing(start - 1).index;
  }

  replaceFieldText(input, text, start, selectionEnd, deleting ? 'deleteContentBackward' : 'insertText');
}

function focusField() {
  activeStep.input.focus({ preventScroll: true });
  openKeyboard();
}

function updateContinue() {
  const canConfirmTicket = activeStep.list && !footer.hidden;
  const canSkipTickets = activeStep === ticketsStep;
  continueButton.disabled = !canConfirmTicket && !canSkipTickets && activeStep !== detailsStep && !activeStep.input?.value.trim();
}

function submitField() {
  if (activeStep === cityStep) {
    if (cityStep.input.value.trim()) showStep(datesStep);
  } else if (activeStep === datesStep) {
    submitDates();
  } else if (activeStep === meetingsStep) {
    meetings.selectFirst();
  } else {
    closeKeyboard();
  }
}

function snapshotStep() {
  const snapshot = screen.cloneNode(false);
  const copy = flow.cloneNode(true);
  if (activeStep === meetingsStep) meetings.copyMapTo(copy);
  if (activeStep === hotelsStep) hotels.copyTo(copy);
  snapshot.classList.add('trip-screen--snapshot');
  snapshot.setAttribute('aria-hidden', 'true');
  snapshot.inert = true;
  copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
  const copiedButton = copy.querySelector('.trip-continue');
  copiedButton.removeAttribute('data-pressed');
  copiedButton.style.transform = getComputedStyle(continueButton).transform;
  copiedButton.style.setProperty('--primary-hover-opacity', getComputedStyle(continueButton, '::before').opacity);
  copiedButton.style.setProperty('--primary-active-opacity', getComputedStyle(continueButton, '::after').opacity);
  if (activeStep.keyboard) {
    copy.querySelector('.trip-keyboard:not([hidden])').style.transform = getComputedStyle(activeStep.keyboard).transform;
  }
  snapshot.append(copy);
  return snapshot;
}

function slideStep(snapshot, back, scrollTop) {
  screen.append(snapshot);
  if (scrollTop) {
    const section = snapshot.querySelector('[data-trip-step]:not([hidden])');
    const scroll = section.querySelector('.trip-hotel-detail__scroll, .trip-recheck__content') ?? section;
    scroll.scrollTop = scrollTop;
  }
  flow.setAttribute('data-sliding', '');
  if (!back) flow.style.zIndex = '1';

  const timing = { duration: 360, easing: 'cubic-bezier(0.25, 0.75, 0.25, 1)', fill: 'both' };
  routeAnimation = [
    snapshot.animate({ transform: ['translateX(0)', back ? 'translateX(100%)' : 'translateX(-28%)'] }, timing),
    flow.animate({ transform: [back ? 'translateX(-28%)' : 'translateX(100%)', 'translateX(0)'] }, timing),
  ];

  Promise.allSettled(routeAnimation.map(animation => animation.finished)).then(() => {
    snapshot.remove();
    flow.removeAttribute('data-sliding');
    flow.style.removeProperty('z-index');
    routeAnimation.forEach(animation => animation.cancel());
    routeAnimation = null;
  });
}

function showStep(next, back = false) {
  if (next === activeStep || routeAnimation) return;
  clearTimeout(calendarAdvanceTimer);
  cityDust.stop();
  const snapshot = ticketLoading.hidden && !reduceMotion.matches && flow.animate ? snapshotStep() : null;
  const scrollTop = (activeStep.scroll ?? activeStep.section).scrollTop;
  closeKeyboard();
  activeStep.section.hidden = true;
  if (activeStep.keyboard) activeStep.keyboard.hidden = true;
  activeStep = next;
  screen.dataset.step = next.name;
  const isTicketDetail = Boolean(next.list);
  if (isTicketDetail && mountedTicketDetail !== next) {
    // Keep each direction's seat controls and fare in its own details view.
    mountedTicketDetail.section.replaceWith(next.section);
    mountedTicketDetail.total.replaceWith(next.total);
    mountedTicketDetail = next;
  }
  next.section.hidden = false;
  backButton.disabled = next === cityStep;
  const city = cityStep.input.value.trim();
  const route = `Москва — ${city}`;
  const tripSummarySteps = [detailsStep, ticketsStep, returnTicketsStep, meetingsStep, hotelsStep, hotelDetailStep];
  const dateRange = (isTicketDetail || tripSummarySteps.includes(next)) ? selectedDateRange() : null;
  title.parentElement.hidden = next === recheckStep;
  title.textContent = dateRange ? route : 'Новая командировка';
  routeLabel.textContent = dateRange
    ? describeTripDates(dateRange)
    : next === cityStep ? 'Из Москвы' : route;
  if (next === ticketsStep) {
    next.section.querySelector('.trip-tickets__route').textContent = `${departureDate.format(dateRange[0])} · ${route}`;
    next.section.scrollTop = back ? next.scrollTop : 0;
  }
  if (next === returnTicketsStep) {
    next.section.querySelector('.trip-tickets__route').textContent = `${departureDate.format(dateRange[1])} · ${city} — Москва`;
    for (const stops of next.section.querySelectorAll('.trip-ticket__stops')) {
      const isTrain = stops.closest('.trip-ticket--train');
      stops.firstElementChild.textContent = !isTrain && city.toLocaleLowerCase('ru') === 'казань' ? 'KZN' : city;
    }
    next.section.scrollTop = back ? next.scrollTop : 0;
  }
  mountedTicketDetail.total.hidden = !isTicketDetail;
  const isTrainDetail = isTicketDetail && Boolean(next.opener.dataset.train);
  const hasSelectedSeat = isTrainDetail && next.section.querySelector('.trip-ticket-detail__available-places [aria-pressed="true"]');
  footer.hidden = [returnTicketsStep, hotelsStep, hotelDetailStep, recheckStep].includes(next) || (isTrainDetail && !hasSelectedSeat);
  continueButton.hidden = next === cityStep || next === datesStep;
  if (isTicketDetail) {
    const isReturn = next === returnTicketDetailStep;
    title.textContent = isReturn ? 'Билет обратно' : 'Билет туда';
    routeLabel.textContent = shortTripDate.format(dateRange[isReturn ? 1 : 0]);
    next.section.scrollTop = back ? next.scrollTop : 0;
  }
  continueButton.textContent = isTrainDetail || next === returnTicketDetailStep
    ? 'Продолжить' : continueLabels[next.name] ?? 'Продолжить';
  updateContinue();
  if (next.keyboard === lettersKeyboard) {
    shifted = !next.input?.value;
    renderKeyboard();
  }

  if (next.keyboard) next.keyboard.hidden = false;
  if (next === meetingsStep) meetings.showMap();
  if (next === hotelsStep) hotels.showMap();
  if (next.scroll && !back) next.scroll.scrollTop = 0;
  if (next === cityStep || next === datesStep) {
    // Give the newly displayed keyboard its closed position before opening it.
    next.keyboard.getBoundingClientRect();
    focusField();
  } else if (isTicketDetail) {
    (back ? continueButton : title).focus({ preventScroll: true });
  } else if (back && next.opener) {
    next.opener.focus({ preventScroll: true });
  } else if (!flow.inert) {
    next.section.querySelector('h2').focus({ preventScroll: true });
  }
  if (snapshot) slideStep(snapshot, back, scrollTop);
}

async function showWithLoading(next, message) {
  if (routeAnimation || !ticketLoading.hidden) return;
  const isRecheck = next === recheckStep;
  closeKeyboard();
  loadingMessage.textContent = message;
  ticketLoading.toggleAttribute('data-recheck', isRecheck);
  ticketLoading.hidden = false;
  flow.inert = true;
  ticketLoading.focus({ preventScroll: true });

  const gather = loadingSpot.getAnimations().find(animation => animation.animationName === 'trip-loading-gather');
  if (gather) {
    await Promise.allSettled([gather.finished]);
  } else {
    await new Promise(resolve => setTimeout(resolve, 600));
  }

  const waitForSweep = () => Promise.allSettled(loadingSweep.getAnimations().map(animation => animation.finished));
  if (isRecheck && gather && !reduceMotion.matches) {
    ticketLoading.setAttribute('data-revealing', '');
    await waitForSweep();
  }

  showStep(next);
  if (gather && !reduceMotion.matches) {
    ticketLoading.setAttribute(isRecheck ? 'data-descending' : 'data-revealing', '');
    await waitForSweep();
  }
  ticketLoading.hidden = true;
  ticketLoading.removeAttribute('data-revealing');
  ticketLoading.removeAttribute('data-descending');
  ticketLoading.removeAttribute('data-recheck');
  flow.inert = false;
  if (next === meetingsStep) meetings.focusInitial();
  else next.section.querySelector('h2').focus({ preventScroll: true });
}

function confirmHotel(selection, button) {
  if (activeStep !== hotelDetailStep || routeAnimation || flow.inert) return;
  hotelDetailStep.opener = button;
  if (choosingOtherHotel) {
    choosingOtherHotel = false;
    hotels.showAlternatives(null);
    const { limit, tickets } = recheckStep.comparison;
    if (selection.price <= limit) {
      continueWithHotelReplacement(selection, tickets);
      return;
    }
  }
  const tickets = [ticketDetailStep, returnTicketDetailStep].filter(detail => detail.confirmed);
  recheckStep.previous = hotelDetailStep;
  recheckStep.opener = null;
  recheckStep.comparison = { ...hotels.recheck(selection), tickets };
  renderTripRecheck(recheckStep.section, {
    ...recheckStep.comparison,
    title: 'Отель подорожал',
    description: 'Замена в лимите. Можно выбрать вручную.',
  });
  showWithLoading(recheckStep, 'Перепроверяем данные');
}

function showHotelRecheckOutcome(current, title, description) {
  renderTripRecheck(recheckStep.section, { title, description, current });
  if (activeStep !== recheckStep) {
    recheckStep.previous = activeStep;
    showStep(recheckStep);
    return;
  }
  recheckStep.scroll.scrollTop = 0;
  recheckStep.section.querySelector('h2').focus({ preventScroll: true });
}

function finishHotelReplacement(replacement) {
  pendingHotelReplacement = null;
  showHotelRecheckOutcome(replacement, 'Отель заменён', 'Новый отель добавлен к поездке.');
}

function setUnavailableTicket(detail, ticket) {
  if (detail.unavailable) detail.unavailable.closest('.trip-ticket').hidden = false;
  detail.unavailable = ticket;
  if (ticket) ticket.closest('.trip-ticket').hidden = true;
}

function continueWithHotelReplacement(replacement, tickets) {
  if (!tickets.length) {
    finishHotelReplacement(replacement);
    return;
  }
  pendingHotelReplacement = replacement;
  for (const detail of [ticketDetailStep, returnTicketDetailStep]) {
    setUnavailableTicket(detail, detail.confirmed);
    detail.confirmed = null;
  }
  ticketsStep.opener = null;
  showWithLoading(ticketsStep, 'Подбираем билеты туда');
}

recheckStep.section.querySelector('[data-recheck-replace]').addEventListener('click', () => {
  if (activeStep !== recheckStep || routeAnimation || flow.inert) return;
  const { replacement, tickets } = recheckStep.comparison;
  continueWithHotelReplacement(replacement, tickets);
});

recheckStep.section.querySelector('[data-recheck-other]').addEventListener('click', event => {
  if (activeStep !== recheckStep || routeAnimation || flow.inert) return;
  choosingOtherHotel = true;
  recheckStep.opener = event.currentTarget;
  hotels.showAlternatives(recheckStep.comparison.current.offer);
  showStep(hotelsStep);
});

recheckStep.section.querySelector('[data-recheck-approval]').addEventListener('click', () => {
  if (activeStep !== recheckStep || routeAnimation || flow.inert) return;
  const { current, tickets } = recheckStep.comparison;
  const description = tickets.length ? 'Запрос создан. Для поездки ещё нужно подобрать билеты.' : 'Запрос создан по новой цене отеля.';
  showHotelRecheckOutcome(current, 'Отель на согласовании', description);
});

reduceMotion.addEventListener('change', event => {
  if (event.matches) routeAnimation?.forEach(animation => animation.cancel());
});

for (const { input } of [cityStep, datesStep, detailsStep]) {
  input.addEventListener('focus', openKeyboard);
  input.addEventListener('click', openKeyboard);
}

for (const { input } of [cityStep, detailsStep]) {
  input.addEventListener('input', () => {
    shifted = !input.value;
    if (layout === 'letters') renderKeyboard();
  });
}

meetingsSection.addEventListener('input', event => {
  if (event.target !== meetingsStep.input) return;
  shifted = !event.target.value;
  if (layout === 'letters') renderKeyboard();
});

for (const step of [cityStep, datesStep]) {
  const { input, clear } = step;
  input.addEventListener('input', () => {
    if (step === cityStep) {
      cityDust.stop();
      renderCitySuggestions();
    } else {
      normalizeTripDateInput(input);
      if (calendarRange && formatTripDateRange(calendarRange) !== input.value) calendarRange = null;
      renderDates();
    }

    updateContinue();
    updateCaret();
    if (step === datesStep) submitDates({ previewCalendar: Boolean(calendarRange) });
  });

  clear.addEventListener('click', () => {
    replaceFieldText(input, '', 0, input.value.length, 'deleteContent');
    focusField();
  });

  for (const event of ['selectionchange', 'select', 'scroll']) {
    input.addEventListener(event, updateCaret);
  }
}

function renderCitySuggestions() {
  const value = cityStep.input.value.trim();
  const query = normalizeTripCityName(value);
  const { matches, exactMatch } = findTripCitySuggestions(query);
  presetCities.hidden = Boolean(value);
  cityResults.hidden = matches.length === 0;
  cityResults.replaceChildren(...matches.map(city => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = city;
    item.append(button);
    return item;
  }));
  cityResults.scrollTop = 0;
  citySuggestionStatus.textContent = value && !exactMatch && matches.length === 0 ? 'Города не найдены' : '';
}

cityStep.section.addEventListener('click', event => {
  const button = event.target.closest('.trip-suggestions--cities button, .trip-city__results button');
  if (!button || routeAnimation) return;

  const { input } = cityStep;
  replaceFieldText(input, button.textContent.trim(), 0, input.value.length, 'insertReplacementText');
  cityDust.play(() => showStep(datesStep));
});

datesStep.input.addEventListener('click', event => {
  const input = event.currentTarget;
  if (event.detail !== 1 || !input.value || input.selectionStart !== input.selectionEnd) return;
  const next = dateCharacters.findIndex(character => {
    const { left, width } = character.getBoundingClientRect();
    return event.clientX < left + width / 2;
  });
  const position = next === -1 ? input.value.length : next;
  input.setSelectionRange(position, position);
  updateCaret();
});

datesStep.input.addEventListener('beforeinput', event => {
  if (!event.cancelable || event.isComposing) return;
  const direction = { deleteContentBackward: 'backward', deleteContentForward: 'forward' }[event.inputType];
  const data = event.data ?? event.dataTransfer?.getData('text/plain');
  if (!direction && (!event.inputType.startsWith('insert') || data == null)) return;

  event.preventDefault();
  editDates(data ?? '', event.inputType, direction);
});

backButton.addEventListener('click', () => {
  if (activeStep === hotelsStep && choosingOtherHotel) {
    if (routeAnimation || flow.inert) return;
    choosingOtherHotel = false;
    showStep(recheckStep, true);
    hotels.showAlternatives(null);
    return;
  }
  const previous = activeStep.list ?? activeStep.previous ?? {
    'return-tickets': ticketDetailStep,
    tickets: detailsStep, details: datesStep, dates: cityStep,
  }[activeStep.name];
  if (previous) showStep(previous, true);
});

meetingsSection.querySelector('.trip-meetings__submit').addEventListener('click', event => {
  if (activeStep !== meetingsStep || routeAnimation || flow.inert) return;
  const places = meetings.selectedPlaces();
  if (!places.length) return;
  meetingsStep.opener = event.currentTarget;
  hotels.prepare(selectedDateRange(), places);
  showWithLoading(hotelsStep, 'Ищем подходящие отели');
});

for (const detail of [ticketDetailStep, returnTicketDetailStep]) {
  const { list } = detail;
  list.section.addEventListener('click', event => {
    const button = event.target.closest('[data-ticket]');
    if (!button || activeStep !== list || routeAnimation || flow.inert) return;
    list.opener = button;
    list.scrollTop = list.section.scrollTop;
    const [outboundDate, returnDate] = selectedDateRange();
    if (detail === ticketDetailStep || detail.opener !== button) {
      detail.opener = button;
      if (detail === returnTicketDetailStep) {
        detail.render(button, returnDate, cityStep.input.value.trim());
      } else {
        detail.render(button, outboundDate);
      }
    }
    showStep(detail);
  });
}

continueButton.addEventListener('click', () => {
  if (routeAnimation || flow.inert) return;
  if (activeStep === ticketDetailStep) {
    activeStep.scrollTop = activeStep.section.scrollTop;
    ticketDetailStep.confirmed = ticketDetailStep.opener;
    returnTicketDetailStep.confirmed = null;
    returnTicketDetailStep.opener = null;
    showWithLoading(returnTicketsStep, 'Подбираем билеты обратно');
    return;
  }

  if (activeStep === returnTicketDetailStep || activeStep === ticketsStep) {
    activeStep.scrollTop = activeStep.section.scrollTop;
    if (activeStep === ticketsStep) {
      activeStep.opener = continueButton;
      ticketDetailStep.confirmed = null;
      returnTicketDetailStep.confirmed = null;
    } else {
      returnTicketDetailStep.confirmed = returnTicketDetailStep.opener;
    }
    if (pendingHotelReplacement) {
      finishHotelReplacement(pendingHotelReplacement);
      return;
    }
    meetingsStep.previous = activeStep;
    showWithLoading(meetingsStep, 'Настраиваем поиск отелей');
    return;
  }

  if (activeStep === detailsStep) {
    pendingHotelReplacement = null;
    for (const detail of [ticketDetailStep, returnTicketDetailStep]) {
      setUnavailableTicket(detail, null);
      detail.confirmed = null;
    }
    showWithLoading(ticketsStep, 'Подбираем билеты туда');
  }
});

function selectedDateRange() {
  return calendarRange ?? parseTripDateRange(datesStep.input.value);
}

async function submitDates({ previewCalendar = false } = {}) {
  clearTimeout(calendarAdvanceTimer);
  const { input } = datesStep;
  const range = selectedDateRange();
  const invalid = !range && tripDateDigits(input.value).length === tripDateSlots.length;
  dateError.hidden = !invalid;
  if (invalid) {
    dateError.textContent = 'Проверьте даты поездки';
    input.setAttribute('aria-invalid', 'true');
  } else {
    input.removeAttribute('aria-invalid');
  }
  if (!range || activeStep !== datesStep || flow.inert) return;

  if (previewCalendar) {
    calendarAdvanceTimer = setTimeout(submitDates, 400);
    return;
  }

  if (routeAnimation) {
    await Promise.allSettled(routeAnimation.map(animation => animation.finished));
    if (activeStep !== datesStep || flow.inert || !selectedDateRange()) return;
  }
  showStep(detailsStep);
}

let beforeCalendar;
const openCalendar = createTripCalendar(screen.querySelector('.trip-calendar'), flow, calendarTrigger, {
  onPreview(range, position, complete) {
    datesStep.input.value = formatTripDateRange(range);
    renderDates();
    dateError.hidden = true;
    const start = position === 'start' ? 0 : tripDateSlots[4];
    dateDust.play(complete, dateCharacters.slice(start, start + 5));
  },
  onChoose(range) {
    const { input } = datesStep;
    calendarRange = range;
    replaceFieldText(input, formatTripDateRange(range), 0, input.value.length, 'insertReplacementText');
  },
  onCancel() {
    dateDust.stop();
    datesStep.input.value = beforeCalendar.value;
    renderDates();
    dateError.hidden = beforeCalendar.errorHidden;
  },
});

calendarTrigger.addEventListener('click', () => {
  clearTimeout(calendarAdvanceTimer);
  closeKeyboard();
  beforeCalendar = { value: datesStep.input.value, errorHidden: dateError.hidden };
  openCalendar(selectedDateRange());
});

setupTripDetails(detailsStep.section, screen.querySelector('.trip-picker'), flow);

document.addEventListener('pointerdown', event => {
  if (continueButton.contains(event.target)) {
    if (event.isPrimary && event.button === 0) {
      pressedPointer = event.pointerId;
      continueButton.setAttribute('data-pressed', '');
      // Keep the button in place until the press is released and its action runs.
      event.preventDefault();
    }
    return;
  }
  if (screen.hasAttribute('data-keyboard-open') && !isKeyboardTarget(event.target)) closeKeyboard();
});

function releaseContinue(event) {
  if (pressedPointer !== event.pointerId) return;
  pressedPointer = null;
  continueButton.removeAttribute('data-pressed');
}

document.addEventListener('pointerup', releaseContinue);
document.addEventListener('pointercancel', releaseContinue);
continueButton.addEventListener('pointerleave', releaseContinue);

screen.addEventListener('focusout', event => {
  if (event.relatedTarget && !isKeyboardTarget(event.relatedTarget)) closeKeyboard();
});

screen.addEventListener('keydown', event => {
  const isSingleLineEnter = event.key === 'Enter' && event.target === activeStep.input && activeStep !== detailsStep;
  if (event.isComposing || (event.key !== 'Escape' && !isSingleLineEnter)) return;
  event.preventDefault();
  if (isSingleLineEnter) submitField();
  else closeKeyboard();
});

footer.addEventListener('pointerdown', event => {
  // Keep the text selection when a key is tapped.
  if (activeStep.keyboard?.contains(event.target) && event.target.closest('button')) event.preventDefault();
});

footer.addEventListener('click', event => {
  const key = event.target.closest('button');
  if (!key || key.disabled || !activeStep.keyboard?.contains(key)) return;

  if (key.dataset.action === 'go') {
    submitField();
    return;
  }

  activeStep.input.focus({ preventScroll: true });
  if (activeStep === datesStep) {
    if (key.dataset.action === 'delete') {
      editDates('', 'deleteContentBackward', 'backward');
    } else {
      editDates(key.dataset.digit, 'insertText');
    }
    return;
  }

  switch (key.dataset.action) {
    case 'shift':
      if (layout === 'letters') {
        shifted = !shifted;
      } else {
        layout = layout === 'numbers' ? 'symbols' : 'numbers';
      }
      break;
    case 'numbers':
      layout = layout === 'letters' ? 'numbers' : 'letters';
      break;
    case 'emoji':
      layout = layout === 'emoji' ? 'letters' : 'emoji';
      break;
    case 'delete':
      editField('', true);
      return;
    case 'space':
      editField(' ');
      return;
    default:
      editField(key.textContent);
      return;
  }

  renderKeyboard();
});

const fieldResize = new ResizeObserver(updateCaret);
fieldResize.observe(cityStep.input);
fieldResize.observe(datesStep.input);
document.fonts.ready.then(updateCaret);

renderKeyboard();
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    if (document.activeElement !== document.body) return;
    focusField();
  });
});
