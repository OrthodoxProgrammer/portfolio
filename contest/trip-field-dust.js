function createFieldDust(canvas, input) {
  const { width, height } = canvas;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 540;
  let frame = null;
  let onComplete;
  let fading = [];

  function stop() {
    if (frame === null) return;
    cancelAnimationFrame(frame);
    frame = null;
    onComplete = undefined;
    canvas.hidden = true;
    for (const element of fading) element.style.removeProperty('opacity');
    fading = [];
  }

  function finish() {
    const complete = onComplete;
    stop();
    complete?.();
  }

  function play(complete, characters) {
    stop();
    if (motion.matches) {
      complete();
      return;
    }

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      complete();
      return;
    }

    const style = getComputedStyle(input);
    const scale = width / input.getBoundingClientRect().width;
    context.clearRect(0, 0, width, height);
    context.globalAlpha = 1;
    context.fillStyle = style.getPropertyValue('--caret-color').trim();
    context.font = `${style.fontWeight} ${parseFloat(style.fontSize) * scale}px ${style.fontFamily}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    if (characters) {
      const { left } = input.getBoundingClientRect();
      for (const character of characters) {
        const bounds = character.getBoundingClientRect();
        const center = bounds.left + bounds.width / 2 - left;
        context.fillText(character.textContent, center * scale, height / 2);
      }
    } else {
      context.fillText(input.value, width / 2, height / 2, width);
    }

    // Sample the visible glyphs so the particles converge on the text being added.
    const pixels = context.getImageData(0, 0, width, height).data;
    const particles = [];
    const spacing = 5;
    for (let y = 0; y < height; y += spacing) {
      for (let x = 0; x < width; x += spacing) {
        if (pixels[(y * width + x) * 4 + 3] < 128) continue;
        const angle = Math.random() * Math.PI * 2;
        const distance = 14 + Math.random() * 84;
        particles.push({
          x, y,
          dx: Math.cos(angle) * distance,
          dy: Math.sin(angle) * distance * 0.65,
          radius: 0.8 + Math.random() * 1.8,
          delay: Math.random() * 0.18,
          opacity: 0.4 + Math.random() * 0.6,
        });
      }
    }
    context.clearRect(0, 0, width, height);
    if (!particles.length) {
      complete();
      return;
    }

    onComplete = complete;
    canvas.hidden = false;
    fading = characters ?? [input];
    function revealText(opacity) {
      for (const element of fading) element.style.opacity = String(opacity);
    }
    revealText(0);
    const start = performance.now();

    function draw(now) {
      const progress = Math.max(0, (now - start) / duration);
      if (progress >= 1) {
        finish();
        return;
      }

      const reveal = Math.min(1, Math.max(0, (progress - 0.46) / 0.42));
      const textOpacity = reveal * reveal * (3 - 2 * reveal);
      revealText(textOpacity);
      context.clearRect(0, 0, width, height);

      for (const particle of particles) {
        const flight = Math.max(0, (progress - particle.delay) / (1 - particle.delay));
        const spread = (1 - flight) ** 2;
        context.globalAlpha = particle.opacity * Math.min(1, flight * 7) * (1 - textOpacity);
        context.beginPath();
        context.arc(particle.x + particle.dx * spread, particle.y + particle.dy * spread, particle.radius, 0, Math.PI * 2);
        context.fill();
      }

      frame = requestAnimationFrame(draw);
    }

    frame = requestAnimationFrame(draw);
  }

  motion.addEventListener('change', finish);
  return { play, stop };
}
