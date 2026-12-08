function createRecheckHotel(template, { offer, room, price, period }, state) {
  const card = template.content.firstElementChild.cloneNode(true);
  const select = selector => card.querySelector(selector);
  select('[data-recheck-hotel-photo]').src = offer.image;
  select('[data-recheck-hotel-name]').textContent = offer.name;
  const rating = hotelFareFormat.format(offer.rating);
  select('[data-recheck-hotel-meta]').textContent = `${rating} · ${formatHotelDistance(offer.distance)} до места встречи`;
  const roomLabel = select('[data-recheck-room]');
  if (state) roomLabel.remove();
  else roomLabel.textContent = room;
  select('[data-recheck-price]').textContent = formatHotelPrice(price);
  select('[data-recheck-rate]').textContent = `${period} · с завтраком`;
  if (state) {
    card.classList.add(`trip-recheck__hotel--${state}`);
    card.setAttribute('aria-label', state === 'current' ? 'Выбранный отель' : 'Отель на замену');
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
