const customTripPurpose = 'Другое';

const tripDetailOptions = {
  purpose: [{ options: [
    'Встреча с коллегами',
    'Встреча с клиентом',
    'Переговоры с партнёрами',
    'Презентация продукта',
    'Запуск проекта',
    'Рабочая сессия',
    'Стратегическая сессия',
    'Обучение сотрудников',
    'Повышение квалификации',
    'Участие в конференции',
    'Участие в выставке',
    'Проведение семинара',
    'Визит в региональный офис',
    'Поддержка запуска отделения',
    'Работа на площадке клиента',
    'Проверка процессов',
    'Внутренний аудит',
    'Исследование пользователей',
    'Приёмка работ',
    customTripPurpose,
  ] }],
  project: [
    { title: 'Ваши проекты', options: ['4148 — Семейный банк', '4632 — Платёжные сервисы'] },
    { title: 'Другие', options: [
      '5071 — Поддержка клиентов',
      '5816 — Сервисы для бизнеса',
      '6024 — Уведомления и рассылки',
      '6137 — Программа лояльности',
      '6245 — Инвестиционная платформа',
      '6312 — Кредитные продукты',
      '6480 — Ипотечные сервисы',
      '6538 — Мобильный банк',
      '6674 — Витрина продуктов',
      '6719 — Безопасность платежей',
      '6843 — Финансовая аналитика',
      '6981 — Сервисы для самозанятых',
      '7036 — Корпоративный банк',
      '7142 — Цифровые документы',
      '7275 — Партнёрская платформа',
      '7390 — Обучение сотрудников',
      '7456 — Региональное развитие',
      '7583 — Автоматизация отчётности',
    ] },
  ],
};

function setupTripDetails(details, picker, flow, editContainer) {
  const title = picker.querySelector('h2');
  const options = picker.querySelector('.trip-picker__options');
  const results = picker.querySelector('#trip-picker-results');
  const empty = picker.querySelector('.trip-picker__empty');
  const searchField = picker.querySelector('.trip-picker__search');
  const search = searchField.querySelector('input');
  const clearSearch = searchField.querySelector('button');
  const detailFields = details.querySelector('.trip-details__fields');
  const editFields = detailFields.cloneNode(true);
  for (const element of editFields.querySelectorAll('[id]')) element.id += '-edit';
  for (const element of editFields.querySelectorAll('[aria-labelledby], [aria-describedby]')) {
    for (const attribute of ['aria-labelledby', 'aria-describedby']) {
      const ids = element.getAttribute(attribute);
      if (ids) element.setAttribute(attribute, ids.split(' ').map(id => `${id}-edit`).join(' '));
    }
  }
  editContainer.append(editFields);
  const sheet = createTripSheet(picker, flow);
  let activeField;

  function setValue(field, value) {
    field.querySelector('.trip-details__value').textContent = value;
    field.toggleAttribute('data-filled', Boolean(value));
    if (field.dataset.picker === 'purpose') {
      const customPurposeField = field.closest('.trip-details__fields').querySelector('.trip-details__custom-purpose');
      customPurposeField.hidden = value !== customTripPurpose;
    }
  }

  function normalize(value) {
    return value.toLocaleLowerCase('ru').replaceAll('ё', 'е');
  }

  function renderOptions() {
    const currentValue = activeField.querySelector('.trip-details__value').textContent;
    const query = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
    clearSearch.hidden = search.value === '';
    results.replaceChildren();

    for (const group of tripDetailOptions[activeField.dataset.picker]) {
      const matches = group.options.filter(value => query.every(term => normalize(value).includes(term)));
      if (!matches.length) continue;
      const section = document.createElement('section');
      if (group.title) {
        const heading = document.createElement('h3');
        heading.textContent = group.title;
        section.append(heading);
      }

      const list = document.createElement('ul');
      for (const value of matches) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = value;
        button.setAttribute('aria-pressed', String(value === currentValue));
        item.append(button);
        list.append(item);
      }
      section.append(list);
      results.append(section);
    }

    empty.textContent = results.childElementCount ? '' : 'Ничего не найдено';
    options.scrollTop = 0;
  }

  function showOptions(field, trigger) {
    activeField = field;
    title.textContent = field.querySelector('.trip-details__label').textContent;
    search.value = '';
    renderOptions();
    sheet.open(trigger);
  }

  for (const field of [...detailFields.querySelectorAll('[data-picker]'), ...editFields.querySelectorAll('[data-picker]')]) {
    const trigger = field.querySelector('.trip-details__trigger');
    trigger.addEventListener('click', () => showOptions(field, trigger));
  }

  search.addEventListener('input', renderOptions);
  clearSearch.addEventListener('click', () => {
    search.value = '';
    search.focus({ preventScroll: true });
    renderOptions();
  });

  options.addEventListener('click', event => {
    const option = event.target.closest('button');
    if (!option) return;
    options.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    option.setAttribute('aria-pressed', 'true');
    setValue(activeField, option.textContent);
    sheet.close();
  });

  return {
    read(container) {
      return {
        purpose: container.querySelector('[data-picker="purpose"] .trip-details__value').textContent,
        project: container.querySelector('[data-picker="project"] .trip-details__value').textContent,
        customPurpose: container.querySelector('textarea').value,
      };
    },
    write(container, { purpose, project, customPurpose }) {
      setValue(container.querySelector('[data-picker="purpose"]'), purpose);
      setValue(container.querySelector('[data-picker="project"]'), project);
      container.querySelector('textarea').value = customPurpose;
    },
  };
}

function setupTripEditForm(form, tripDetails, onSave) {
  const { city, departure, returnDate, reason } = form.elements;
  const notice = form.querySelector('.trip-edit__notice');
  const dateFormat = /^\d{2}[.,/]?\d{2}$/;
  let original;

  function getDates() {
    if (![departure, returnDate].every(input => dateFormat.test(input.value.trim()))) return null;
    const dates = parseTripDateRange(departure.value + returnDate.value, original.dates[0].getFullYear());
    if (dates && formatTripDateRange(dates) === formatTripDateRange(original.dates)) return original.dates;
    return dates;
  }

  function refresh() {
    for (const input of [departure, returnDate]) {
      input.setCustomValidity('');
      input.parentElement.querySelector('button').hidden = !input.value;
    }
    const dates = getDates();
    notice.hidden = !dates || dates === original.dates || (!original.hotel && !original.tickets.length);
  }

  form.addEventListener('input', refresh);
  form.addEventListener('click', event => {
    const clear = event.target.closest('.trip-edit__clear');
    if (!clear) return;
    const input = clear.parentElement.querySelector('input');
    input.value = '';
    input.focus({ preventScroll: true });
    refresh();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const dates = getDates();
    if (!dates) {
      for (const input of [departure, returnDate]) {
        const digits = tripDateDigits(input.value);
        if (!dateFormat.test(input.value.trim()) || !isCompleteTripDateRange(digits + digits)) {
          input.setCustomValidity('Введите дату в формате ДД.ММ');
        }
      }
    }
    if (!form.reportValidity() || !dates) return;
    onSave({ dates, ...tripDetails.read(form), reason: reason.value.trim() });
  });
  form.noValidate = true;

  return {
    open(trip) {
      original = trip;
      city.value = trip.city;
      [departure.value, returnDate.value] = trip.dates.map(date => shortTripDate.format(date));
      tripDetails.write(form, trip);
      reason.value = trip.reason ?? '';
      form.hidden = false;
      refresh();
    },
    close() { form.hidden = true; },
    save() { form.requestSubmit(); },
  };
}
