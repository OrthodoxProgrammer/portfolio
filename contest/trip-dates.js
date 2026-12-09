const tripDateMask = '__.__ — __.__';
const tripDateSlots = Array.from(tripDateMask.matchAll(/_/g), match => match.index);

function tripDateDigits(value) {
  return value.replace(/\D/g, '');
}

function formatTripDateSlots(slots) {
  let index = 0;
  return tripDateMask.replace(/_/g, () => slots[index++] ?? '_');
}

function normalizeTripDateInput(input) {
  const { value, selectionStart } = input;
  if (/^[\d_]{2}\.[\d_]{2} — [\d_]{2}\.[\d_]{2}$/.test(value)) return;

  const digits = tripDateDigits(value).slice(0, tripDateSlots.length);
  const formatted = digits ? formatTripDateSlots(digits) : '';
  if (value === formatted) return;

  const digitsBeforeCaret = tripDateDigits(value.slice(0, selectionStart)).length;
  const caret = formatted ? tripDateSlots[digitsBeforeCaret] ?? formatted.length : 0;
  input.value = formatted;
  input.setSelectionRange(caret, caret);
}

function getTripDateEdit(input, text, direction) {
  const { value, selectionStart, selectionEnd } = input;
  const slots = tripDateSlots.map(index => value[index] ?? '_');
  const digits = tripDateDigits(text);
  if (!digits && !direction) return null;

  let start = tripDateSlots.filter(index => index < selectionStart).length;
  let end = tripDateSlots.filter(index => index < selectionEnd).length;
  if (direction && start === end) {
    start = direction === 'backward'
      ? slots.findLastIndex((digit, index) => index < start && digit !== '_')
      : slots.findIndex((digit, index) => index >= start && digit !== '_');
    if (start === -1) return null;
    end = start + 1;
  }

  slots.fill('_', start, end);
  const inserted = digits.slice(0, slots.length - start);
  for (let index = 0; index < inserted.length; index++) {
    slots[start + index] = inserted[index];
  }

  const formatted = slots.some(digit => digit !== '_') ? formatTripDateSlots(slots) : '';
  const caret = formatted ? tripDateSlots[start + inserted.length] ?? formatted.length : 0;
  return { value: formatted, caret };
}

function isCompleteTripDateRange(value) {
  const digits = tripDateDigits(value);
  if (digits.length !== tripDateSlots.length) return false;

  return [0, 4].every(offset => {
    const day = Number(digits.slice(offset, offset + 2));
    const month = Number(digits.slice(offset + 2, offset + 4));
    // The mask has no year. A leap year also allows February 29.
    const daysInMonth = new Date(Date.UTC(2000, month, 0)).getUTCDate();
    return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth;
  });
}

const shortTripDate = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit' });
const tripDuration = new Intl.NumberFormat('ru-RU', { style: 'unit', unit: 'day', unitDisplay: 'long' });

function parseTripDateRange(value, year = new Date().getFullYear()) {
  if (!isCompleteTripDateRange(value)) return null;
  const digits = tripDateDigits(value);
  function dateAt(offset, year) {
    const day = Number(digits.slice(offset, offset + 2));
    const month = Number(digits.slice(offset + 2, offset + 4)) - 1;
    let date = new Date(year, month, day);
    // February 29 has no year in the field. Use the next year in which it exists.
    while (date.getMonth() !== month) date = new Date(++year, month, day);
    return date;
  }

  const start = dateAt(0, year);
  let end = dateAt(4, start.getFullYear());
  if (end < start) end = dateAt(4, start.getFullYear() + 1);
  return [start, end];
}

function formatTripDateRange(range) {
  return range.map(date => date ? shortTripDate.format(date) : '__.__').join(' — ');
}

function tripCalendarDays(range) {
  const [start, end] = range.map(date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  return (end - start) / 86400000 + 1;
}

function describeTripDates(range) {
  return `${formatTripDateRange(range)} (${tripDuration.format(tripCalendarDays(range))})`;
}

function createTripCalendar(calendar, flow, trigger, { onPreview, onChoose, onCancel }) {
  const monthLabel = calendar.querySelector('.trip-calendar__month');
  const days = calendar.querySelector('.trip-calendar__days');
  const monthName = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' });
  const fullDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' });
  let month;
  let start;
  let end;
  let autoCloseTimer;
  let confirming = false;
  const sheet = createTripSheet(calendar, flow, () => {
    clearTimeout(autoCloseTimer);
    autoCloseTimer = undefined;
    if (!confirming) onCancel();
  });

  function showRange() {
    const hasRange = Boolean(end);
    for (const button of days.children) {
      const date = new Date(month.getFullYear(), month.getMonth(), Number(button.dataset.day));
      const isStart = date.getTime() === start?.getTime();
      const isEnd = date.getTime() === end?.getTime();
      const inRange = isStart || isEnd || (hasRange && date > start && date < end);
      const weekday = date.getDay();
      const joinsNext = hasRange && inRange && !isEnd && weekday !== 0 && button.nextElementSibling;
      const joinsPrevious = isEnd && !isStart && weekday !== 1 && button.previousElementSibling;
      button.setAttribute('aria-pressed', String(inRange));
      button.toggleAttribute('data-range-join', Boolean(joinsNext || joinsPrevious));
      if (isStart && isEnd) button.dataset.range = 'single';
      else if (isStart) button.dataset.range = 'start';
      else if (isEnd) button.dataset.range = 'end';
      else if (inRange) button.dataset.range = 'inside';
      else delete button.dataset.range;
    }
  }

  function renderMonth() {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const count = new Date(year, monthIndex + 1, 0).getDate();
    const firstColumn = (month.getDay() + 6) % 7 + 1;

    monthLabel.textContent = monthName.format(month);
    days.replaceChildren();
    for (let day = 1; day <= count; day++) {
      const date = new Date(year, monthIndex, day);
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.day = String(day);
      button.textContent = String(day);
      button.setAttribute('aria-label', fullDate.format(date));
      if (day === 1) button.style.gridColumnStart = String(firstColumn);
      days.append(button);
    }
    showRange();
  }

  function open(range) {
    confirming = false;
    [start, end] = range ?? [null, null];
    const initial = start ?? new Date();
    month = new Date(initial.getFullYear(), initial.getMonth(), 1);
    renderMonth();
    sheet.open(trigger);
  }

  days.addEventListener('click', event => {
    const button = event.target.closest('button[data-day]');
    if (!button) return;

    clearTimeout(autoCloseTimer);
    autoCloseTimer = undefined;
    const date = new Date(month.getFullYear(), month.getMonth(), Number(button.dataset.day));
    const position = !start || end || date < start ? 'start' : 'end';
    if (!start || end) {
      start = date;
      end = null;
    } else {
      [start, end] = start <= date ? [start, date] : [date, start];
    }
    showRange();
    const range = [start, end];
    const chosenAt = performance.now();
    onPreview(range, position, () => {
      if (!range[1]) return;

      autoCloseTimer = setTimeout(async () => {
        confirming = true;
        await sheet.close();
        onChoose(range);
      }, Math.max(0, 400 - (performance.now() - chosenAt)));
    });
  });

  calendar.querySelector('.trip-calendar__navigation').addEventListener('click', event => {
    const control = event.target.closest('button[data-month-offset]');
    if (!control) return;
    month.setMonth(month.getMonth() + Number(control.dataset.monthOffset));
    renderMonth();
  });

  return open;
}
