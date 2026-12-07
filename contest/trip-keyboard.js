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
const detailsStep = getTripStep('details', lettersKeyboard, '.trip-details__custom-purpose');
const ticketsStep = { name: 'tickets', section: screen.querySelector('[data-trip-step="tickets"]') };
const ticketDetailStep = { name: 'ticket-detail', section: screen.querySelector('[data-trip-step="ticket-detail"]') };
const ticketTotal = footer.querySelector('.trip-ticket-detail__total');
const departureDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const renderTicketDetail = createTripTicketDetail(ticketDetailStep.section, ticketTotal, departureDate);
const ticketLoading = screen.querySelector('.trip-loading');
const loadingSpot = ticketLoading.querySelector('.trip-loading__spot');
const loadingSweep = ticketLoading.querySelector('.trip-loading__sweep');
const loadingSound = screen.querySelector('.trip-loading-sound');
const continueLabels = {
  details: 'Перейти к оформлению',
  tickets: 'Билеты не нужны',
  'ticket-detail': 'Выбрать этот рейс',
};
const dust = createCityDust(cityStep.field.querySelector('.trip-city__dust'), cityStep.input);
const suggestions = cityStep.section.querySelector('.trip-suggestions');
const dateError = datesStep.section.querySelector('.trip-dates-error');
const calendarTrigger = datesStep.section.querySelector('.trip-calendar-trigger');
const characterKeys = [...lettersKeyboard.querySelectorAll('.trip-keyboard__keys button:not([data-action])')];
const shiftKey = lettersKeyboard.querySelector('[data-action="shift"]');
const layoutKey = lettersKeyboard.querySelector('[data-action="numbers"]');
const emojiKey = lettersKeyboard.querySelector('[data-action="emoji"]');
const graphemes = new Intl.Segmenter('ru', { granularity: 'grapheme' });
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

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
let ticketOpener;
let ticketListScroll = 0;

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
  dust.stop();
  activeStep.keyboard.inert = false;
  screen.setAttribute('data-keyboard-open', '');
  updateCaret();
}

function closeKeyboard() {
  screen.removeAttribute('data-keyboard-open');
  if (activeStep.keyboard) activeStep.keyboard.inert = true;
  activeStep.input?.blur();
}

function isKeyboardTarget(target) {
  return activeStep.field?.contains(target) || activeStep.keyboard?.contains(target);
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
  if (edit) replaceFieldText(input, edit.value, 0, input.value.length, inputType, edit.caret);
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
  continueButton.disabled = activeStep !== detailsStep && !activeStep.input?.value.trim();
}

function snapshotStep() {
  const snapshot = screen.cloneNode(false);
  const copy = flow.cloneNode(true);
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
  if (scrollTop) snapshot.querySelector('[data-trip-step]:not([hidden])').scrollTop = scrollTop;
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
  dust.stop();
  const snapshot = (next !== ticketsStep || back) && !reduceMotion.matches && flow.animate ? snapshotStep() : null;
  const scrollTop = activeStep.section.scrollTop;
  closeKeyboard();
  activeStep.section.hidden = true;
  if (activeStep.keyboard) activeStep.keyboard.hidden = true;
  activeStep = next;
  screen.dataset.step = next.name;
  next.section.hidden = false;
  backButton.disabled = next === cityStep;
  const route = `Москва — ${cityStep.input.value.trim()}`;
  const dateRange = [detailsStep, ticketsStep, ticketDetailStep].includes(next) ? selectedDateRange() : null;
  title.textContent = dateRange ? route : 'Новая командировка';
  routeLabel.textContent = dateRange
    ? describeTripDates(dateRange)
    : next === cityStep ? 'Из Москвы' : route;
  if (next === ticketsStep) {
    next.section.querySelector('.trip-tickets__route').textContent = `${departureDate.format(dateRange[0])} · ${route}`;
    next.section.scrollTop = back ? ticketListScroll : 0;
  }
  ticketTotal.hidden = next !== ticketDetailStep;
  if (next === ticketDetailStep) {
    title.textContent = 'Билет туда';
    routeLabel.textContent = shortTripDate.format(dateRange[0]);
    next.section.scrollTop = 0;
  }
  continueButton.textContent = next === ticketDetailStep && ticketOpener.dataset.train
    ? 'Выбрать места'
    : continueLabels[next.name] ?? 'Продолжить';
  updateContinue();
  if (next.keyboard === lettersKeyboard) {
    shifted = !next.input.value;
    renderKeyboard();
  }

  if (next.keyboard) next.keyboard.hidden = false;
  if (next === cityStep || next === datesStep) {
    // Give the newly displayed keyboard its closed position before opening it.
    next.keyboard.getBoundingClientRect();
    focusField();
  } else if (next === ticketDetailStep) {
    title.focus({ preventScroll: true });
  } else if (next === ticketsStep && back) {
    ticketOpener.focus({ preventScroll: true });
  } else if (!flow.inert) {
    next.section.querySelector('h2').focus({ preventScroll: true });
  }
  if (snapshot) slideStep(snapshot, back, scrollTop);
}

async function showTickets() {
  if (routeAnimation || !ticketLoading.hidden) return;
  closeKeyboard();
  ticketLoading.hidden = false;
  flow.inert = true;
  ticketLoading.focus({ preventScroll: true });

  const gather = loadingSpot.getAnimations().find(animation => animation.animationName === 'trip-loading-gather');
  if (gather) {
    loadingSound.currentTime = 0;
    // Start on the button press so the lead-in in the sound aligns with the reveal.
    loadingSound.play().catch(() => {});
    await Promise.allSettled([gather.finished]);
  } else {
    await new Promise(resolve => setTimeout(resolve, 600));
  }

  showStep(ticketsStep);
  if (gather && !reduceMotion.matches) {
    ticketLoading.setAttribute('data-revealing', '');
    await Promise.allSettled(loadingSweep.getAnimations().map(animation => animation.finished));
  }
  ticketLoading.hidden = true;
  ticketLoading.removeAttribute('data-revealing');
  flow.inert = false;
  ticketsStep.section.querySelector('h2').focus({ preventScroll: true });
}

reduceMotion.addEventListener('change', event => {
  if (!event.matches) return;
  routeAnimation?.forEach(animation => animation.cancel());
  loadingSound.pause();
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

for (const step of [cityStep, datesStep]) {
  const { input, clear } = step;
  input.addEventListener('input', () => {
    if (step === cityStep) {
      dust.stop();
    } else {
      normalizeTripDateInput(input);
      if (calendarRange && formatTripDateRange(calendarRange) !== input.value) calendarRange = null;
      dateError.hidden = true;
      input.removeAttribute('aria-invalid');
    }

    updateContinue();
    updateCaret();
  });

  clear.addEventListener('click', () => {
    replaceFieldText(input, '', 0, input.value.length, 'deleteContent');
    focusField();
  });

  for (const event of ['selectionchange', 'select', 'scroll']) {
    input.addEventListener(event, updateCaret);
  }
}

suggestions.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;

  closeKeyboard();
  const { input } = cityStep;
  replaceFieldText(input, button.textContent.trim(), 0, input.value.length, 'insertReplacementText');
  dust.play();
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
  const previous = { 'ticket-detail': ticketsStep, tickets: detailsStep, details: datesStep, dates: cityStep }[activeStep.name];
  if (previous) showStep(previous, true);
});

ticketsStep.section.addEventListener('click', event => {
  const button = event.target.closest('[data-ticket]');
  if (!button || activeStep !== ticketsStep || routeAnimation || flow.inert) return;
  ticketOpener = button;
  ticketListScroll = ticketsStep.section.scrollTop;
  renderTicketDetail(button, selectedDateRange()[0]);
  showStep(ticketDetailStep);
});

continueButton.addEventListener('click', () => {
  if (activeStep === cityStep) {
    showStep(datesStep);
    return;
  }

  if (activeStep === detailsStep) {
    showTickets();
    return;
  }

  if (activeStep !== datesStep) return;
  if (selectedDateRange()) {
    showStep(detailsStep);
    return;
  }

  dateError.textContent = tripDateDigits(datesStep.input.value).length < tripDateSlots.length
    ? 'Укажите обе даты'
    : 'Проверьте даты поездки';
  dateError.hidden = false;
  datesStep.input.setAttribute('aria-invalid', 'true');
  focusField();
});

function selectedDateRange() {
  return calendarRange ?? parseTripDateRange(datesStep.input.value);
}

const openCalendar = createTripCalendar(screen.querySelector('.trip-calendar'), flow, calendarTrigger, range => {
  const { input } = datesStep;
  calendarRange = range;
  replaceFieldText(input, formatTripDateRange(range), 0, input.value.length, 'insertReplacementText');
});

calendarTrigger.addEventListener('click', () => {
  closeKeyboard();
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
  closeKeyboard();
});

footer.addEventListener('pointerdown', event => {
  // Keep the text selection when a key is tapped.
  if (activeStep.keyboard?.contains(event.target) && event.target.closest('button')) event.preventDefault();
});

footer.addEventListener('click', event => {
  const key = event.target.closest('button');
  if (!key || key.disabled || !activeStep.keyboard?.contains(key)) return;

  if (key.dataset.action === 'go') {
    closeKeyboard();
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
