function createTripSheet(sheet, flow, onClose) {
  const panel = sheet.querySelector('.trip-sheet__panel');
  const closeButton = sheet.querySelector('.trip-sheet__close');
  let trigger;

  function open(opener) {
    if (!sheet.hidden) return;
    trigger = opener;
    trigger.setAttribute('aria-expanded', 'true');
    flow.inert = true;
    sheet.hidden = false;
    sheet.inert = false;
    panel.getBoundingClientRect();
    sheet.setAttribute('data-open', '');
    closeButton.focus({ preventScroll: true });
  }

  function close() {
    if (!sheet.hasAttribute('data-open')) return;
    onClose?.();
    sheet.removeAttribute('data-open');
    sheet.inert = true;
    trigger.setAttribute('aria-expanded', 'false');

    function finish() {
      sheet.hidden = true;
      flow.inert = false;
      trigger.focus({ preventScroll: true });
    }

    const transitions = panel.getAnimations();
    if (transitions.length) {
      Promise.allSettled(transitions.map(transition => transition.finished)).then(finish);
    } else {
      finish();
    }
  }

  closeButton.addEventListener('click', close);
  sheet.addEventListener('click', event => {
    if (event.target === sheet) close();
  });
  sheet.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }

    if (event.key !== 'Tab') return;
    const controls = [...panel.querySelectorAll('button:not([disabled]), input:not([disabled])')]
      .filter(control => !control.closest('[hidden]'));
    const from = event.shiftKey ? controls[0] : controls.at(-1);
    const to = event.shiftKey ? controls.at(-1) : controls[0];
    if (document.activeElement === from) {
      event.preventDefault();
      to.focus();
    }
  });

  return { open, close };
}
