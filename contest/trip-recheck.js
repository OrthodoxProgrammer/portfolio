function createRecheckHotel(template, { offer, room, price, period }, state) {
  const card = template.content.firstElementChild.cloneNode(true);
  const select = selector => card.querySelector(selector);
  select('[data-recheck-hotel-photo]').src = offer.image;
  select('[data-recheck-hotel-name]').textContent = offer.name;
  select('[data-recheck-hotel-meta]').textContent = formatHotelMeta(offer);
  const roomLabel = select('[data-recheck-room]');
  if (state) roomLabel.remove();
  else roomLabel.textContent = room;
  select('[data-recheck-price]').textContent = formatHotelPrice(price);
  select('[data-recheck-rate]').textContent = `${period} · с завтраком`;
  if (state) {
    card.classList.add(`trip-recheck__hotel--${state}`);
    card.setAttribute('aria-label', state === 'current' ? 'Выбранный отель' : 'Отель на замену');
  }
  select('[data-recheck-increase]').hidden = state !== 'current';
  select('.trip-recheck__swap').hidden = state !== 'replacement';
  return card;
}

function renderTripRecheck(section, { title, description, current, replacement }) {
  const select = selector => section.querySelector(selector);
  const template = select('.trip-recheck__hotel-template');
  const cards = [createRecheckHotel(template, current, replacement ? 'current' : undefined)];
  if (replacement) {
    cards.push(createRecheckHotel(template, replacement, 'replacement'));
  }
  select('h2').textContent = title;
  select('.trip-recheck__description').textContent = description;
  select('[data-recheck-other]').hidden = !replacement;
  select('.trip-recheck__icon').hidden = !replacement;
  select('.trip-recheck__actions').hidden = !replacement;
  select('.trip-recheck__cards').replaceChildren(...cards);
}

function renderTripReview(section, { hotel, outbound, inbound, transfer, perDiem, editing, hotelTemplate }) {
  setTripTransferTip(section, false);
  const clone = name => section.querySelector(`[data-review-${name}-template]`).content.firstElementChild.cloneNode(true);
  function cell(content, kind, label, empty = false, tag = 'div') {
    const row = document.createElement(tag);
    row.className = 'trip-review__cell';
    row.dataset.reviewCell = kind;
    row.toggleAttribute('data-add', empty);
    const face = document.createElement('div');
    face.className = 'trip-review__cell-face';
    face.append(content);
    const actions = document.createElement('div');
    actions.className = 'trip-review__cell-actions';
    actions.inert = true;
    for (const action of empty ? ['edit'] : ['edit', 'remove']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.reviewAction = action;
      const verb = empty ? 'Добавить' : action === 'edit' ? 'Изменить' : 'Удалить';
      button.setAttribute('aria-label', `${verb}: ${label}`);
      const icon = document.createElement('img');
      icon.alt = '';
      icon.src = `assets/trip-review-${empty ? 'add' : action === 'edit' ? 'edit' : 'delete'}.svg`;
      button.append(icon);
      actions.append(button);
    }
    row.append(face, actions);
    return row;
  }

  function add(kind, label, tag) {
    const button = clone('add');
    button.setAttribute('aria-label', `Добавить: ${label}`);
    return cell(button, kind, label, true, tag);
  }

  const hotelSlot = section.querySelector('[data-review-hotel]');
  if (hotel) {
    const { offer, price, period } = hotel;
    let hotelCard;
    if (editing) {
      hotelCard = clone('hotel');
      hotelCard.querySelector('img').src = offer.image;
      hotelCard.querySelector('.trip-hotels__card-name').textContent = offer.name;
      hotelCard.querySelector('.trip-hotels__card-meta').textContent = `${period.replace(/^за\s+/, '')} · с завтраком`;
    } else {
      hotelCard = createTripHotelListItem(hotelTemplate, offer, price, `${period} · с завтраком`).firstElementChild;
      hotelCard.dataset.reviewAction = 'details';
    }
    hotelSlot.replaceChildren(cell(hotelCard, 'hotel', 'отель'));
  } else {
    hotelSlot.replaceChildren(add('hotel', 'отель'));
  }

  function ticketCell(booking, kind, label) {
    if (!booking) return add(kind, label, 'li');
    const card = cloneTripTicketSummary(booking, 'div', !editing);
    card.querySelector('button').dataset.reviewAction = 'details';
    return cell(card, kind, label, false, 'li');
  }

  const tickets = section.querySelector('[data-review-tickets]');
  tickets.replaceChildren(...(outbound || inbound
    ? [ticketCell(outbound, 'outbound', 'билет туда'), ticketCell(inbound, 'inbound', 'билет обратно')]
    : [add('tickets', 'билеты', 'li')]));

  const transferControl = clone('transfer');
  transferControl.querySelector('input').checked = transfer === true;
  const extras = section.querySelector('[data-review-extras]');
  const allowance = clone('per-diem');
  allowance.querySelector('[data-review-per-diem]').textContent = perDiem == null ? 'Не нужны' : formatHotelPrice(perDiem);
  if (editing) {
    allowance.removeAttribute('tabindex');
    allowance.querySelector('small').hidden = perDiem == null;
    transferControl.setAttribute('data-review-cell', 'transfer');
    extras.replaceChildren(transferControl, allowance);
    return;
  }
  extras.replaceChildren(
    transfer == null ? add('transfer', 'трансфер') : cell(transferControl, 'transfer', 'трансфер'),
    perDiem == null ? add('per-diem', 'суточные') : cell(allowance, 'per-diem', 'суточные'),
  );
}

function cloneTripTicketSummary(booking, tag, showFare = false) {
  const source = booking.button.closest('.trip-ticket');
  const card = document.createElement(tag);
  card.className = source.className;
  card.append(...source.cloneNode(true).children);
  if (showFare) {
    card.querySelector('.trip-ticket__price').textContent = formatHotelPrice(booking.price);
    if (booking.seat) card.querySelector('.trip-ticket__badge').textContent = booking.note;
  } else {
    card.querySelector('.trip-ticket__fare').remove();
  }
  return card;
}

let transferTipTimeout;

function setTripTransferTip(section, show) {
  clearTimeout(transferTipTimeout);
  const tip = section.querySelector('#trip-review-transfer-tip');
  if (!tip) return;
  const toggle = tip.parentElement.querySelector('input');
  tip.hidden = !show;
  if (show) {
    toggle.setAttribute('aria-describedby', tip.id);
    tip.removeAttribute('data-below');
    tip.toggleAttribute('data-below', tip.getBoundingClientRect().top < section.getBoundingClientRect().top);
    transferTipTimeout = setTimeout(() => setTripTransferTip(section, false), 3000);
  } else {
    toggle.removeAttribute('aria-describedby');
  }
}

function setupTripReviewSwipes(section, reduceMotion) {
  let openCell;
  let drag;
  let suppressClick = false;
  let previewShown = false;
  let previewCell;

  function stopPreview() {
    previewCell?.removeAttribute('data-swipe-hint');
    previewCell = null;
  }

  function showPreview() {
    if (previewShown) return;
    previewShown = true;
    if (reduceMotion.matches) return;
    previewCell = section.querySelector('.trip-review__cell:not([data-add])');
    previewCell?.setAttribute('data-swipe-hint', '');
  }

  function setOpen(cell, open) {
    if (openCell && openCell !== cell) setOpen(openCell, false);
    cell.toggleAttribute('data-open', open);
    cell.querySelector('.trip-review__cell-actions').inert = !open;
    openCell = open ? cell : null;
  }

  section.addEventListener('pointerdown', event => {
    stopPreview();
    suppressClick = false;
    if (event.button !== 0 || !event.isPrimary) return;
    const cell = event.target.closest('.trip-review__cell');
    if (openCell && openCell !== cell) setOpen(openCell, false);
    if (!cell || !event.target.closest('.trip-review__cell-face')) return;
    const width = cell.querySelector('.trip-review__cell-actions').getBoundingClientRect().width;
    const scale = cell.getBoundingClientRect().width / 335;
    drag = { cell, id: event.pointerId, x: event.clientX, y: event.clientY, limit: width + 12 * scale, active: false };
  });

  section.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const { cell, x, y, limit } = drag;
    const dx = event.clientX - x;
    if (!drag.active) {
      const dy = Math.abs(event.clientY - y);
      if (dy > 8 && dy >= Math.abs(dx)) { drag = null; return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) <= dy || (dx > 0 && openCell !== cell)) return;
      drag.active = true;
      setTripTransferTip(section, false);
      cell.setAttribute('data-dragging', '');
      cell.setPointerCapture(event.pointerId);
    }
    const start = openCell === cell ? -limit : 0;
    cell.style.setProperty('--review-drag', `${Math.min(0, Math.max(-limit, start + dx))}px`);
  });

  function finish(event) {
    if (drag?.id !== event.pointerId) return;
    const { cell, x, limit, active } = drag;
    drag = null;
    if (!active) return;
    suppressClick = true;
    const dx = event.clientX - x;
    const alreadyOpen = openCell === cell;
    setOpen(cell, event.type === 'pointerup' ? (alreadyOpen ? dx < limit * 0.3 : dx < -limit * 0.3) : alreadyOpen);
    cell.removeAttribute('data-dragging');
    cell.style.removeProperty('--review-drag');
  }

  for (const type of ['pointerup', 'pointercancel']) section.addEventListener(type, finish);
  section.addEventListener('lostpointercapture', event => {
    if (event.target === drag?.cell) finish(event);
  });
  section.addEventListener('dragstart', event => event.preventDefault());

  section.addEventListener('click', event => {
    const row = event.target.closest('.trip-review__cell-face');
    if (event.detail === 0 || (!suppressClick && (!openCell || !openCell.contains(row)))) return;
    event.preventDefault();
    event.stopPropagation();
    if (!suppressClick) setOpen(openCell, false);
    suppressClick = false;
  }, true);

  section.addEventListener('keydown', event => {
    stopPreview();
    const cell = event.target.closest('.trip-review__cell');
    if (!cell) return;
    if (event.key === 'ArrowLeft' && openCell !== cell) {
      event.preventDefault();
      setTripTransferTip(section, false);
      setOpen(cell, true);
      cell.querySelector('.trip-review__cell-actions button').focus();
    } else if (openCell === cell && ['ArrowRight', 'Escape'].includes(event.key)) {
      event.preventDefault();
      setOpen(cell, false);
      cell.querySelector('.trip-review__cell-face :is(button, input, [tabindex])').focus();
    }
  });

  section.addEventListener('animationend', event => {
    if (event.animationName === 'trip-review-swipe-hint') stopPreview();
  });
  section.addEventListener('scroll', stopPreview, { passive: true });
  reduceMotion.addEventListener('change', stopPreview);

  return {
    showPreview,
    close() {
      stopPreview();
      if (openCell) setOpen(openCell, false);
    },
  };
}

function renderTripApproval(section, { hotel, tickets, route, dates }) {
  const select = selector => section.querySelector(selector);
  const withTickets = tickets.length > 0;
  select('[data-approval-description]').textContent = hotel && withTickets
    ? 'Руководитель проверит поездку, выбранные билеты и отель.'
    : 'Руководитель проверит параметры поездки.';
  select('[data-approval-route]').textContent = route;
  const period = hotelDateFormat.formatRange(...dates);
  select('[data-approval-dates]').textContent = `${period} · ${tripDuration.format(tripCalendarDays(dates))}`;
  select('[data-approval-hotel-price]').textContent = formatHotelPrice(hotel?.price ?? 0);
  const ticketTotal = tickets.reduce((total, ticket) => total + ticket.price, 0);
  select('[data-approval-ticket-price]').textContent = formatHotelPrice(ticketTotal);
  const next = [withTickets && 'оформит билеты', hotel && 'забронирует отель'].filter(Boolean).join(' и ');
  select('[data-approval-next]').textContent = next
    ? `После одобрения тревел-менеджер ${next}.`
    : 'После одобрения можно готовиться к поездке.';
}

function getTripChanges(approved, requested) {
  const dates = trip => hotelDateFormat.formatRange(...trip.dates);
  const datesChanged = dates(approved) !== dates(requested);
  const purpose = trip => (trip.purpose === customTripPurpose ? trip.customPurpose.trim() : trip.purpose) || 'Не указана';
  const hotel = trip => trip.hotel
    ? `${trip.hotel.offer.name} · ${trip.hotel.room} · ${formatHotelPrice(trip.hotel.price)}`
    : 'Отель не нужен';
  const ticket = booking => {
    if (!booking) return 'Не выбран';
    const times = [...booking.button.closest('.trip-ticket').querySelectorAll('time')].map(time => time.textContent);
    const carrier = booking.label.split(' · ').slice(1).join(' · ');
    return [carrier, times.join(' — '), booking.seat && booking.note, formatHotelPrice(booking.price)]
      .filter(Boolean).join(' · ');
  };
  const fields = [
    ['Даты поездки', dates],
    ['Цель командировки', purpose],
    ['Проект', trip => trip.project],
  ];
  // The new dates already explain why the current bookings need to be chosen again.
  if (!datesChanged || requested.hotel) fields.push(['Отель', hotel]);
  if (!datesChanged || requested.outbound) fields.push(['Билет туда', trip => ticket(trip.outbound)]);
  if (!datesChanged || requested.inbound) fields.push(['Билет обратно', trip => ticket(trip.inbound)]);
  fields.push(['Трансфер', trip => trip.transfer ? 'Нужен' : 'Не нужен']);
  return fields.map(([label, format]) => ({ label, before: format(approved), after: format(requested) }))
    .filter(({ before, after }) => before !== after);
}

function renderTripChangeApproval(section, changes, reason) {
  section.querySelector('[data-change-values]').replaceChildren(...changes.map(({ label, before, after }) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const values = document.createElement('dd');
    const oldValue = document.createElement('span');
    const newValue = document.createElement('span');
    term.textContent = label;
    oldValue.className = 'trip-change-request__before';
    oldValue.textContent = before;
    newValue.className = 'trip-change-request__after';
    newValue.textContent = `→ ${after}`;
    values.append(oldValue, ' ', newValue);
    row.append(term, values);
    return row;
  }));
  section.querySelector('[data-change-reason]').hidden = !reason;
  section.querySelector('[data-change-reason-value]').textContent = reason;
}

function renderActiveTrip(section, { hotel, tickets, transfer, perDiem, cancelled = false }) {
  const select = selector => section.querySelector(selector);
  select('.trip-active__cancelled').hidden = !cancelled;
  select('.trip-active__actions').hidden = cancelled;
  const hotelCard = select('[data-active-hotel]');
  hotelCard.hidden = !hotel;
  select('[data-active-no-hotel]').hidden = Boolean(hotel);
  select('[data-active-share="hotel"]').hidden = !hotel || cancelled;
  if (hotel) {
    hotelCard.querySelector('img').src = hotel.offer.image;
    hotelCard.querySelector('.trip-hotels__card-name').textContent = hotel.offer.name;
    hotelCard.querySelector('.trip-hotels__card-meta').textContent = `${hotel.period.replace(/^за\s+/, '')} · с завтраком`;
  }

  const list = select('[data-active-tickets]');
  list.hidden = !tickets.length;
  select('[data-active-no-tickets]').hidden = Boolean(tickets.length);
  select('[data-active-share="tickets"]').hidden = !tickets.length || cancelled;
  list.replaceChildren(...tickets.map(ticket => {
    const card = cloneTripTicketSummary(ticket, 'li');
    card.querySelector('.trip-ticket__open').remove();
    return card;
  }));
  select('[data-active-transfer]').textContent = transfer ? 'Нужен' : 'Не нужен';
  select('[data-active-per-diem]').textContent = perDiem == null ? 'Не нужны' : formatHotelPrice(perDiem);
}

function setupActiveTripShare(dialog, flow) {
  const panel = dialog.querySelector('.trip-share__panel');
  const grab = panel.querySelector('.trip-share__grab');
  const preview = dialog.querySelector('[data-share-preview]');
  const status = dialog.querySelector('[role="status"]');
  const systemShare = dialog.querySelector('[data-share-system]');
  let payload;
  let drag;

  function resetDrag() {
    drag = null;
    panel.removeAttribute('data-dragging');
    panel.style.removeProperty('--share-drag');
  }

  const sheet = createTripSheet(dialog, flow, resetDrag);
  grab.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, y: event.clientY };
    grab.setPointerCapture(event.pointerId);
    panel.setAttribute('data-dragging', '');
  });
  grab.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    panel.style.setProperty('--share-drag', `${Math.max(0, event.clientY - drag.y)}px`);
  });
  grab.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    const distance = event.clientY - drag.y;
    panel.removeAttribute('data-dragging');
    if (distance > panel.offsetHeight * 0.18) sheet.close();
    else resetDrag();
  });
  grab.addEventListener('lostpointercapture', resetDrag);

  dialog.querySelector('[data-share-copy]').addEventListener('click', async () => {
    const current = payload;
    try {
      await navigator.clipboard.writeText(current.text);
      if (payload === current && dialog.hasAttribute('data-open')) status.textContent = 'Данные скопированы';
    } catch {
      if (payload !== current || !dialog.hasAttribute('data-open')) return;
      const range = document.createRange();
      range.selectNodeContents(preview);
      const selection = document.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Текст выделен. Скопируйте его с клавиатуры или сохраните в файл.';
    }
  });

  dialog.querySelector('[data-share-download]').addEventListener('click', () => {
    downloadTripFile(payload.text, 'text/plain;charset=utf-8', payload.filename);
  });

  dialog.querySelector('[data-share-mail]').addEventListener('click', () => {
    const subject = encodeURIComponent(payload.subject);
    const body = encodeURIComponent(payload.text);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  });

  systemShare.addEventListener('click', async () => {
    const current = payload;
    systemShare.disabled = true;
    try {
      await navigator.share(current.shareData);
      if (payload === current) sheet.close();
    } catch (error) {
      if (error.name !== 'AbortError' && payload === current && dialog.hasAttribute('data-open')) {
        status.textContent = 'Не удалось открыть список приложений.';
      }
    } finally {
      if (payload === current) systemShare.disabled = false;
    }
  });

  return function open(opener, { hotel, tickets, route, dates }) {
    const isHotel = opener.dataset.activeShare === 'hotel';
    const details = isHotel
      ? [hotel.offer.name, hotel.room, hotel.period].filter(Boolean)
      : tickets.map(({ label, note, seat }) => [label, note, seat].filter(Boolean).join(' · '));
    const period = hotelDateFormat.formatRange(...dates);
    const subject = `${isHotel ? 'Отель' : 'Билеты'} · ${route}`;
    const text = [route, period, ...details].join('\n');
    const shareData = { title: subject, text };
    preview.textContent = text;
    status.textContent = '';
    systemShare.disabled = false;
    systemShare.hidden = !navigator.share || (navigator.canShare && !navigator.canShare(shareData));
    payload = {
      subject, text, shareData,
      filename: isHotel ? 'отель.txt' : 'билеты.txt',
    };
    sheet.open(opener);
  };
}

function downloadActiveTripCalendar({ route, dates, hotel }) {
  const calendarDate = date => [
    date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0'),
  ].join('');
  const escapeValue = value => value.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const end = new Date(dates[1]);
  end.setDate(end.getDate() + 1);
  const contents = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Alcher//Trip prototype//RU',
    'BEGIN:VEVENT',
    `UID:${Date.now()}@alcher.trip`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART;VALUE=DATE:${calendarDate(dates[0])}`,
    `DTEND;VALUE=DATE:${calendarDate(end)}`,
    `SUMMARY:${escapeValue(`Командировка ${route}`)}`,
    ...(hotel ? [`DESCRIPTION:${escapeValue(hotel.offer.name)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
  downloadTripFile(contents, 'text/calendar;charset=utf-8', 'командировка.ics');
}

function downloadTripFile(contents, type, filename) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const download = document.createElement('a');
  download.href = url;
  download.download = filename;
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setupTripApprovalMessage(section, changesSection, dialog, flow) {
  const draft = dialog.querySelector('textarea');
  const status = dialog.querySelector('[role="status"]');
  const drafts = new Map();
  let draftKey;
  const sheet = createTripSheet(dialog, flow, () => drafts.set(draftKey, draft.value));

  for (const screen of [section, changesSection]) {
    const trigger = screen.querySelector('[data-approval-contact]');
    trigger.addEventListener('click', () => {
      const route = section.querySelector('[data-approval-route]').textContent;
      const subject = screen === section ? 'заявку на командировку' : 'изменения в командировке';
      draftKey = `${subject} ${route}`;
      draft.value = drafts.get(draftKey) ?? `Антон, добрый день! Посмотрите, пожалуйста, ${subject} «${route}».`;
      status.textContent = '';
      sheet.open(trigger);
    });
  }

  dialog.querySelector('[data-approval-copy]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      status.textContent = 'Текст скопирован';
    } catch {
      draft.select();
      status.textContent = 'Текст выделен. Скопируйте его с клавиатуры.';
    }
  });
  return sheet;
}
