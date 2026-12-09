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
  return cell;
});
const departureDateEnd = tripDateSlots[3] + 1;
const returnDateStart = tripDateSlots[4];
for (const part of [
  dateCharacters.slice(0, departureDateEnd),
  dateCharacters.slice(departureDateEnd, returnDateStart),
  dateCharacters.slice(returnDateStart),
]) {
  const group = document.createElement('span');
  group.append(...part);
  dateDisplay.append(group);
}
const detailsStep = getTripStep('details', lettersKeyboard, '.trip-details__custom-purpose');
const ticketsStep = { name: 'tickets', section: screen.querySelector('[data-trip-step="tickets"]') };
const returnTicketsStep = { name: 'return-tickets', section: createReturnTicketList(ticketsStep.section) };
const meetingsSection = screen.querySelector('[data-trip-step="meetings"]');
const meetingsStep = {
  name: 'meetings', section: meetingsSection, keyboard: lettersKeyboard,
  field: meetingsSection.querySelector('.trip-meetings__panel'),
};
const hotelsSection = screen.querySelector('[data-trip-step="hotels"]');
const hotelLocations = screen.querySelector('.trip-hotels__locations');
const hotelTip = createTripSheet(screen.querySelector('.trip-hotels-tip'), flow);
let hotelTipShown = false;
const hotelsStep = {
  name: 'hotels', section: hotelsSection,
  get scroll() { return getTripHotelResultsScroll(this.section); },
};
meetingsStep.previous = hotelsStep;
const hotelDetailStep = {
  name: 'hotel-detail', section: screen.querySelector('[data-trip-step="hotel-detail"]'), previous: hotelsStep,
};
const reviewStep = { name: 'review', section: screen.querySelector('[data-trip-step="review"]') };
const tripEditForm = reviewStep.section.querySelector('.trip-edit__fields');
const cancelTripButton = reviewStep.section.querySelector('.trip-review__cancel');
const cancelTripDialog = screen.querySelector('#trip-cancel');
const cancelTripSheet = createTripSheet(cancelTripDialog, flow);
const tripDetails = setupTripDetails(detailsStep.section, screen.querySelector('.trip-picker'), flow,
  tripEditForm.querySelector('.trip-edit__pickers'));
const tripEditor = setupTripEditForm(tripEditForm, tripDetails, saveTripEdit);
reviewStep.field = tripEditForm.querySelector('.trip-details__custom-purpose');
reviewStep.input = reviewStep.field.querySelector('textarea');
let editingTrip = false;
const allowanceDialog = screen.querySelector('#trip-review-allowance');
const allowanceSheet = createTripSheet(allowanceDialog, flow);
const allowanceInput = allowanceDialog.querySelector('input');
const defaultPerDiem = 4565;
let reviewChoice;
const recheckStep = {
  name: 'recheck', section: screen.querySelector('[data-trip-step="recheck"]'), previous: reviewStep,
};
const approvalSection = screen.querySelector('[data-trip-step="approval"]');
const approvalStep = { name: 'approval', section: approvalSection, scroll: approvalSection.querySelector('.trip-recheck__content') };
const activeTripSection = screen.querySelector('[data-trip-step="active-trip"]');
const activeTripStep = {
  name: 'active-trip', section: activeTripSection, previous: approvalStep,
  scroll: activeTripSection.querySelector('.trip-active__content'),
};
const changeApprovalSection = screen.querySelector('[data-trip-step="change-approval"]');
const changeApprovalStep = {
  name: 'change-approval', section: changeApprovalSection, previous: activeTripStep,
  scroll: changeApprovalSection.querySelector('.trip-recheck__content'),
};
changeApprovalSection.querySelector('[data-change-approver]').append(
  approvalSection.querySelector('.trip-approval__approver').cloneNode(true),
);
const approvalMessage = setupTripApprovalMessage(approvalSection, changeApprovalSection,
  screen.querySelector('.trip-approval-message'), flow);
const changeBanner = activeTripSection.querySelector('.trip-change-banner');
const activeTripEdit = screen.querySelector('.trip-active-edit');
const bookingRemove = screen.querySelector('.trip-booking-remove');
const openActiveTripShare = setupActiveTripShare(screen.querySelector('#trip-share'), flow);
const approvalDisplayTime = 10000;
const approvalCompletionTime = 2400;
// The reference track starts with silence. Cue the chime at the start of the success sweep.
const approvalSoundCue = 2.44;
const approvalSound = screen.querySelector('.trip-approval-sound');
hotelDetailStep.scroll = hotelDetailStep.section.querySelector('.trip-hotel-detail__scroll');
recheckStep.scroll = recheckStep.section.querySelector('.trip-recheck__content');
const ticketDetailSection = screen.querySelector('[data-trip-step="ticket-detail"]');
const ticketTotal = footer.querySelector('.trip-ticket-detail__total');
const departureDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const ticketDetailStep = getTicketDetailStep(ticketsStep, ticketDetailSection, ticketTotal);
const returnTicketDetailStep = getTicketDetailStep(returnTicketsStep, ticketDetailSection.cloneNode(true), ticketTotal.cloneNode(true));
const ticketLoading = screen.querySelector('.trip-loading');
const loadingMessage = ticketLoading.querySelector('.trip-loading__message');
const loadingProgress = ticketLoading.querySelector('.trip-loading__progress');
const loadingCompletion = ticketLoading.querySelector('.trip-loading__completion');
const loadingSpot = ticketLoading.querySelector('.trip-loading__spot');
const loadingSweep = ticketLoading.querySelector('.trip-loading__sweep');
const continueLabels = {
  details: 'Перейти к оформлению',
  tickets: 'Доберусь самостоятельно',
  hotels: 'Отель не нужен',
  review: 'Отправить на согласование',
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
const reviewSwipes = setupTripReviewSwipes(reviewStep.section, reduceMotion);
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
  locationsButton: hotelLocations,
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
let choosingOtherHotel = false;
let approvalAdvanceTimer;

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
    button.setAttribute('aria-label', `${label} в ${departure}`);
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
  if (activeStep === reviewStep) activeStep.input.scrollIntoView({ block: 'nearest' });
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
  const canContinue = [ticketsStep, hotelsStep, reviewStep, detailsStep].includes(activeStep);
  continueButton.disabled = !canConfirmTicket && !canContinue && !activeStep.input?.value.trim();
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
    const scroll = getTripHotelResultsScroll(section)
      ?? section.querySelector('.trip-hotel-detail__scroll, .trip-recheck__content')
      ?? section;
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
  if (activeStep === approvalStep) clearTimeout(approvalAdvanceTimer);
  if (activeStep === reviewStep) {
    reviewSwipes.close();
    setTripTransferTip(reviewStep.section, false);
  }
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
  hotelLocations.hidden = next !== hotelsStep;
  activeTripEdit.hidden = next !== activeTripStep || Boolean(activeTripStep.trip?.cancelled);
  cancelTripButton.hidden = next !== reviewStep || !editingTrip;
  bookingRemove.hidden = !editingTrip || reviewChoice?.start !== next || (!isTicketDetail && next !== hotelDetailStep);
  if (!bookingRemove.hidden) {
    const label = { hotel: 'отель', outbound: 'билет туда', inbound: 'билет обратно' }[reviewChoice.kind];
    bookingRemove.setAttribute('aria-label', `Удалить ${label}`);
  }
  const city = cityStep.input.value.trim();
  const route = `Москва — ${city}`;
  const tripSummarySteps = [detailsStep, ticketsStep, returnTicketsStep, meetingsStep, hotelsStep, hotelDetailStep, activeTripStep];
  const dateRange = (isTicketDetail || tripSummarySteps.includes(next)) ? selectedDateRange() : null;
  const isStatusScreen = [recheckStep, approvalStep, changeApprovalStep].includes(next);
  title.parentElement.hidden = isStatusScreen;
  title.textContent = next === reviewStep
    ? (editingTrip ? 'Изменить командировку' : 'Проверьте данные')
    : dateRange ? route : 'Новая командировка';
  routeLabel.hidden = next === reviewStep;
  routeLabel.textContent = dateRange
    ? describeTripDates(dateRange)
    : next === cityStep ? 'Из Москвы' : route;
  if (next === ticketsStep) {
    next.section.querySelector('.trip-tickets__route').textContent = `${departureDate.format(dateRange[0])} · ${route}`;
    for (const stops of next.section.querySelectorAll('.trip-ticket__stops')) {
      const isTrain = stops.closest('.trip-ticket--train');
      stops.lastElementChild.textContent = !isTrain && city.toLocaleLowerCase('ru') === 'казань' ? 'KZN' : city;
    }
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
  footer.hidden = isStatusScreen || [returnTicketsStep, hotelDetailStep, activeTripStep].includes(next)
    || (next === hotelsStep && choosingOtherHotel) || (isTrainDetail && !hasSelectedSeat);
  continueButton.hidden = next === cityStep || next === datesStep;
  if (isTicketDetail) {
    const isReturn = next === returnTicketDetailStep;
    title.textContent = isReturn ? 'Билет обратно' : 'Билет туда';
    routeLabel.textContent = shortTripDate.format(dateRange[isReturn ? 1 : 0]);
    next.section.scrollTop = back ? next.scrollTop : 0;
  }
  continueButton.textContent = isTrainDetail || next === returnTicketDetailStep
    ? 'Продолжить'
    : next === reviewStep && editingTrip ? 'Сохранить' : continueLabels[next.name] ?? 'Продолжить';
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
  } else if (next === reviewStep || next === activeTripStep) {
    title.focus({ preventScroll: true });
  } else if (next === meetingsStep && !flow.inert) {
    meetings.focusInitial();
  } else if (!flow.inert) {
    next.section.querySelector('h2').focus({ preventScroll: true });
  }
  if (snapshot) slideStep(snapshot, back, scrollTop);
}

async function showWithLoading(next, message) {
  if (routeAnimation || !ticketLoading.hidden) return;
  const isRecheck = next === recheckStep;
  const completesApproval = next === activeTripStep;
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

  let completionFinished;
  if (completesApproval) {
    ticketLoading.setAttribute('data-approving', '');
    loadingProgress.setAttribute('aria-hidden', 'true');
    loadingCompletion.hidden = false;
    approvalSound.currentTime = approvalSoundCue;
    approvalSound.play().catch(() => {});
    completionFinished = new Promise(resolve => setTimeout(resolve, approvalCompletionTime));
  } else {
    showStep(next);
  }
  if (gather && !reduceMotion.matches) {
    ticketLoading.setAttribute(isRecheck ? 'data-descending' : 'data-revealing', '');
    await waitForSweep();
  }
  if (completesApproval) {
    loadingProgress.hidden = true;
    loadingSweep.hidden = true;
    await completionFinished;
    approvalSound.pause();
    showStep(next);
  }
  ticketLoading.hidden = true;
  if (completesApproval) {
    loadingCompletion.hidden = true;
    loadingProgress.hidden = false;
    loadingSweep.hidden = false;
    loadingProgress.removeAttribute('aria-hidden');
  }
  ticketLoading.removeAttribute('data-revealing');
  ticketLoading.removeAttribute('data-descending');
  ticketLoading.removeAttribute('data-recheck');
  ticketLoading.removeAttribute('data-approving');
  flow.inert = false;
  if (next === approvalStep) {
    approvalAdvanceTimer = setTimeout(async () => {
      if (activeStep !== approvalStep) return;
      await approvalMessage.close();
      if (activeStep === approvalStep) showWithLoading(activeTripStep, 'Обновляем статус поездки');
    }, approvalDisplayTime);
  }
  if (next === hotelsStep && !hotelTipShown) {
    hotelTipShown = true;
    hotelTip.open(hotelLocations);
  } else if (next === meetingsStep) {
    meetings.focusInitial();
  } else if (next === activeTripStep) {
    title.focus({ preventScroll: true });
  } else {
    next.section.querySelector('h2').focus({ preventScroll: true });
  }
}

function confirmHotel(selection, button) {
  if (activeStep !== hotelDetailStep || routeAnimation || flow.inert) return;
  hotelDetailStep.opener = button;
  if (reviewChoice?.kind === 'hotel') {
    reviewStep.hotel = selection;
    finishReviewChoice();
    return;
  }
  if (choosingOtherHotel) {
    choosingOtherHotel = false;
    hotels.showAlternatives(null);
    const { limit, tickets } = recheckStep.comparison;
    if (selection.price <= limit) {
      showTripApproval(selection, tickets);
      return;
    }
  }
  openTripReview(selection, button);
}

function confirmedTripTickets() {
  return [ticketDetailStep.booking, returnTicketDetailStep.booking].filter(Boolean);
}

function captureTicketBooking(detail) {
  const carrier = detail.section.querySelector('[data-ticket-carrier]').textContent;
  const direction = detail === ticketDetailStep ? 'Билет туда' : 'Билет обратно';
  return {
    button: detail.opener,
    label: `${direction} · ${carrier}`,
    note: detail.total.querySelector('[data-ticket-fare-note]').textContent,
    price: Number(detail.total.firstElementChild.textContent.replace(/\D/g, '')),
    seat: detail.section.querySelector('.trip-ticket-detail__available-places [aria-pressed="true"]')?.getAttribute('aria-label'),
  };
}

function refreshTripReview(kind) {
  reviewSwipes.close();
  renderTripReview(reviewStep.section, {
    hotel: reviewStep.hotel,
    outbound: ticketDetailStep.booking,
    inbound: returnTicketDetailStep.booking,
    transfer: reviewStep.transfer,
    perDiem: reviewStep.perDiem,
    editing: editingTrip,
    hotelTemplate: hotelsSection.querySelector('.trip-hotels__card-template'),
  });
  const cell = kind && (reviewStep.section.querySelector(`[data-review-cell="${kind}"]`)
    ?? reviewStep.section.querySelector('[data-review-cell="tickets"], [data-review-cell="outbound"]'));
  reviewStep.opener = cell?.querySelector('.trip-review__cell-face :is(button, input, [tabindex])');
}

function finishReviewChoice() {
  const { kind } = reviewChoice;
  reviewChoice = null;
  refreshTripReview(kind);
  showStep(reviewStep, true);
}

function removeReviewItem(kind) {
  if (kind === 'hotel') reviewStep.hotel = null;
  else if (kind === 'transfer') reviewStep.transfer = null;
  else if (kind === 'per-diem') reviewStep.perDiem = null;
  else if (kind === 'outbound') ticketDetailStep.booking = null;
  else if (kind === 'inbound') returnTicketDetailStep.booking = null;
}

bookingRemove.addEventListener('click', () => {
  if (bookingRemove.hidden || routeAnimation || flow.inert) return;
  removeReviewItem(reviewChoice.kind);
  finishReviewChoice();
});

function openTripReview(hotel, opener) {
  activeStep.opener = opener;
  reviewStep.previous = activeStep;
  reviewStep.hotel = hotel;
  refreshTripReview();
  showStep(reviewStep);
  reviewStep.section.scrollTop = 0;
  reviewSwipes.showPreview();
}

function submitTripReview() {
  reviewSwipes.close();
  setTripTransferTip(reviewStep.section, false);
  reviewStep.opener = continueButton;
  const tickets = confirmedTripTickets();
  if (!reviewStep.hotel) {
    showTripApproval(null, tickets);
    return;
  }
  recheckStep.opener = null;
  recheckStep.comparison = { ...hotels.recheck(reviewStep.hotel), tickets };
  renderTripRecheck(recheckStep.section, {
    ...recheckStep.comparison,
    title: 'Отель подорожал',
    description: 'Новая цена превышает бюджет поездки. Мы подобрали замену в пределах лимита.',
  });
  showWithLoading(recheckStep, 'Перепроверяем данные');
}

function showTripApproval(hotel, selectedTickets) {
  // Associate this audio element with the user's click. The source starts with two seconds of silence.
  approvalSound.currentTime = 0;
  approvalSound.play().catch(() => {});
  approvalSound.pause();
  const city = cityStep.input.value.trim();
  const trip = {
    hotel, tickets: selectedTickets,
    outbound: ticketDetailStep.booking,
    inbound: returnTicketDetailStep.booking,
    city,
    route: `Москва — ${city}`,
    dates: selectedDateRange(),
    ...tripDetails.read(detailsStep.section),
    transfer: reviewStep.transfer,
    perDiem: reviewStep.perDiem,
  };
  activeTripStep.trip = trip;
  activeTripStep.pendingTrip = null;
  changeBanner.hidden = true;
  renderTripApproval(approvalSection, trip);
  renderActiveTrip(activeTripSection, trip);
  approvalStep.previous = activeStep;
  showWithLoading(approvalStep, 'Перепроверяем данные');
}

function restoreReviewBookings(trip) {
  reviewStep.hotel = trip.hotel;
  reviewStep.transfer = trip.transfer;
  reviewStep.perDiem = trip.perDiem;
  ticketDetailStep.booking = trip.outbound;
  returnTicketDetailStep.booking = trip.inbound;
}

activeTripEdit.addEventListener('click', () => {
  if (activeStep !== activeTripStep || routeAnimation || flow.inert) return;
  activeTripStep.opener = activeTripEdit;
  editingTrip = true;
  const trip = activeTripStep.pendingTrip ?? activeTripStep.trip;
  reviewStep.editDates = trip.dates;
  if (trip.dates !== activeTripStep.trip.dates) hotels.prepare(trip.dates);
  reviewStep.keyboard = lettersKeyboard;
  restoreReviewBookings(trip);
  tripEditor.open(trip);
  refreshTripReview();
  showStep(reviewStep);
  reviewStep.section.scrollTop = 0;
});

function closeTripEdit() {
  const approved = activeTripStep.trip;
  restoreReviewBookings(approved);
  if (reviewStep.editDates !== approved.dates) hotels.prepare(approved.dates);
  editingTrip = false;
  delete reviewStep.editDates;
  showStep(activeTripStep, true);
  delete reviewStep.keyboard;
  tripEditor.close();
}

cancelTripButton.addEventListener('click', () => {
  if (editingTrip && activeStep === reviewStep && !routeAnimation && !flow.inert) {
    cancelTripSheet.open(cancelTripButton);
  }
});

cancelTripDialog.querySelector('[data-cancel-keep]').addEventListener('click', cancelTripSheet.close);
cancelTripDialog.querySelector('[data-cancel-confirm]').addEventListener('click', async () => {
  await cancelTripSheet.close();
  const trip = activeTripStep.trip;
  trip.cancelled = true;
  activeTripStep.pendingTrip = null;
  changeBanner.hidden = true;
  renderActiveTrip(activeTripSection, trip);
  closeTripEdit();
  activeTripStep.scroll.scrollTop = 0;
  activeTripSection.querySelector('.trip-active__cancelled').focus({ preventScroll: true });
});

function saveTripEdit(fields) {
  if (!editingTrip || activeStep !== reviewStep || routeAnimation || flow.inert) return;
  const { dates } = fields;
  const approved = activeTripStep.trip;
  const original = activeTripStep.pendingTrip ?? approved;
  const changedDates = dates !== original.dates;
  const trip = {
    ...original,
    ...fields,
    hotel: changedDates ? null : reviewStep.hotel,
    outbound: changedDates ? null : ticketDetailStep.booking,
    inbound: changedDates ? null : returnTicketDetailStep.booking,
    tickets: changedDates ? [] : confirmedTripTickets(),
    transfer: reviewStep.transfer,
  };
  const changes = getTripChanges(approved, trip);
  activeTripStep.pendingTrip = changes.length ? trip : null;
  changeBanner.hidden = !changes.length;
  if (changes.length) renderTripChangeApproval(changeApprovalSection, changes, trip.reason);
  closeTripEdit();
  if (changes.length) {
    activeTripStep.scroll.scrollTop = 0;
    changeBanner.focus({ preventScroll: true });
  }
}

activeTripSection.addEventListener('click', event => {
  if (activeStep !== activeTripStep || routeAnimation || flow.inert) return;
  const button = event.target.closest('button');
  if (!button) return;
  const trip = activeTripStep.trip;
  if (button.hasAttribute('data-active-calendar')) {
    downloadActiveTripCalendar(trip);
  } else if (button.hasAttribute('data-active-share')) {
    openActiveTripShare(button, trip);
  } else if (button === changeBanner) {
    activeTripStep.opener = changeBanner;
    showStep(changeApprovalStep);
  }
});

recheckStep.section.querySelector('[data-recheck-replace]').addEventListener('click', event => {
  if (activeStep !== recheckStep || routeAnimation || flow.inert) return;
  const { replacement, tickets } = recheckStep.comparison;
  recheckStep.opener = event.currentTarget;
  showTripApproval(replacement, tickets);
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
  const description = tickets.length ? 'Запрос создан. Для поездки ещё нужно подобрать билеты.' : 'Запрос создан по новой цене отеля.';
  renderTripRecheck(recheckStep.section, { title: 'Отель на согласовании', description, current });
  recheckStep.scroll.scrollTop = 0;
  recheckStep.section.querySelector('h2').focus({ preventScroll: true });
});

reduceMotion.addEventListener('change', event => {
  if (event.matches) routeAnimation?.forEach(animation => animation.cancel());
});

for (const { input } of [cityStep, datesStep, detailsStep, reviewStep]) {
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
  if (activeStep === reviewStep && editingTrip) {
    if (routeAnimation || flow.inert) return;
    closeTripEdit();
    return;
  }
  if (activeStep === reviewChoice?.start) {
    if (routeAnimation || flow.inert) return;
    finishReviewChoice();
    return;
  }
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

reviewStep.section.addEventListener('click', event => {
  if (activeStep !== reviewStep || routeAnimation || flow.inert) return;
  const button = event.target.closest('[data-review-action]');
  const cell = button?.closest('[data-review-cell]');
  if (!cell) return;
  const { reviewCell: kind } = cell.dataset;
  const { reviewAction: action } = button.dataset;
  const detail = kind === 'outbound' ? ticketDetailStep : returnTicketDetailStep;
  reviewSwipes.close();
  if (action === 'remove') {
    removeReviewItem(kind);
    refreshTripReview(kind);
    reviewStep.opener?.focus({ preventScroll: true });
    return;
  }

  if (kind === 'per-diem') {
    allowanceInput.value = reviewStep.perDiem ?? defaultPerDiem;
    allowanceSheet.open(cell.querySelector('.trip-review__cell-face :is(button, [tabindex])'));
    return;
  }
  if (kind === 'transfer') {
    let toggle = cell.querySelector('input');
    if (!toggle) {
      reviewStep.transfer = false;
      refreshTripReview(kind);
      toggle = reviewStep.opener;
    }
    toggle.click();
    toggle.focus({ preventScroll: true });
    return;
  }

  const list = kind === 'hotel' ? hotelsStep : kind === 'inbound' ? returnTicketsStep : ticketsStep;
  const start = action === 'details' ? (kind === 'hotel' ? hotelDetailStep : detail) : list;
  if (start === hotelDetailStep) {
    renderHotelDetail(reviewStep.hotel.offer, selectedDateRange());
  } else if (start === detail && detail.booking) {
    const [outboundDate, inboundDate] = selectedDateRange();
    const { button: bookedButton, seat } = detail.booking;
    detail.opener = bookedButton;
    if (detail === ticketDetailStep) detail.render(bookedButton, outboundDate);
    else detail.render(bookedButton, inboundDate, cityStep.input.value.trim());
    [...detail.section.querySelectorAll('.trip-ticket-detail__available-places button')]
      .find(place => place.getAttribute('aria-label') === seat)?.click();
  }
  reviewChoice = { start, kind };
  showStep(start);
});

reviewStep.section.addEventListener('change', event => {
  if (!event.target.matches('[data-review-cell="transfer"] input')) return;
  reviewStep.transfer = event.target.checked;
  setTripTransferTip(reviewStep.section, reviewStep.transfer);
});

allowanceDialog.querySelector('form').addEventListener('submit', async event => {
  event.preventDefault();
  reviewStep.perDiem = allowanceInput.valueAsNumber;
  await allowanceSheet.close();
  refreshTripReview('per-diem');
  reviewStep.opener?.focus({ preventScroll: true });
});

hotelLocations.addEventListener('click', event => {
  if (activeStep !== hotelsStep || routeAnimation || flow.inert) return;
  hotelsStep.opener = event.currentTarget;
  showStep(meetingsStep);
});

meetingsSection.querySelector('.trip-meetings__submit').addEventListener('click', () => {
  if (activeStep !== meetingsStep || routeAnimation || flow.inert) return;
  const places = meetings.selectedPlaces();
  if (!places.length) return;
  hotels.applyPlaces(places);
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
  if (activeStep === reviewStep) {
    if (editingTrip) tripEditor.save();
    else submitTripReview();
    return;
  }
  if (activeStep === hotelsStep) {
    if (reviewChoice) {
      reviewStep.hotel = null;
      finishReviewChoice();
    } else openTripReview(null, continueButton);
    return;
  }
  if (activeStep === ticketDetailStep) {
    activeStep.scrollTop = activeStep.section.scrollTop;
    const booking = captureTicketBooking(ticketDetailStep);
    if (reviewChoice?.kind === 'outbound') {
      ticketDetailStep.booking = booking;
      finishReviewChoice();
      return;
    }
    if (reviewChoice) reviewChoice.outbound = booking;
    else {
      ticketDetailStep.booking = booking;
      returnTicketDetailStep.booking = null;
    }
    returnTicketDetailStep.opener = null;
    showStep(returnTicketsStep);
    return;
  }

  if (activeStep === returnTicketDetailStep || activeStep === ticketsStep) {
    activeStep.scrollTop = activeStep.section.scrollTop;
    if (activeStep === ticketsStep) {
      activeStep.opener = continueButton;
      ticketDetailStep.booking = null;
      if (reviewChoice?.kind !== 'outbound') returnTicketDetailStep.booking = null;
    } else {
      returnTicketDetailStep.booking = captureTicketBooking(returnTicketDetailStep);
      if (reviewChoice?.outbound) ticketDetailStep.booking = reviewChoice.outbound;
    }
    if (reviewChoice) {
      finishReviewChoice();
      return;
    }
    hotelsStep.previous = activeStep;
    hotelsStep.opener = null;
    hotels.prepare(selectedDateRange());
    showWithLoading(hotelsStep, 'Ищем подходящие отели');
    return;
  }

  if (activeStep === detailsStep) {
    reviewStep.transfer = false;
    reviewStep.perDiem = defaultPerDiem;
    for (const detail of [ticketDetailStep, returnTicketDetailStep]) {
      detail.booking = null;
    }
    showWithLoading(ticketsStep, 'Подбираем билеты');
  }
});

function selectedDateRange() {
  return reviewStep.editDates ?? calendarRange ?? parseTripDateRange(datesStep.input.value);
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

document.addEventListener('pointerdown', event => {
  if (activeStep === reviewStep && !event.target.closest('.trip-review__transfer')) {
    setTripTransferTip(reviewStep.section, false);
  }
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
  if (activeStep === reviewStep && event.key === 'Escape') setTripTransferTip(reviewStep.section, false);
  const isSingleLineEnter = event.key === 'Enter' && event.target === activeStep.input && event.target.tagName !== 'TEXTAREA';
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
