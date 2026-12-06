function createCityDust(canvas, input) {
  const { width, height } = canvas;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 540;
  let frame = null;

  function stop() {
    if (frame === null) return;
    cancelAnimationFrame(frame);
    frame = null;
    canvas.hidden = true;
    input.style.removeProperty('opacity');
  }

  function play() {
    stop();
    if (motion.matches) return;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return;

    const style = getComputedStyle(input);
    const scale = width / input.getBoundingClientRect().width;
    context.clearRect(0, 0, width, height);
    context.globalAlpha = 1;
    context.fillStyle = style.getPropertyValue('--caret-color').trim();
    context.font = `${style.fontWeight} ${parseFloat(style.fontSize) * scale}px ${style.fontFamily}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(input.value, width / 2, height / 2, width);

    // Sample the label's silhouette so the dust converges on the actual letters.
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
    if (!particles.length) return;

    canvas.hidden = false;
    input.style.opacity = '0';
    const start = performance.now();

    function draw(now) {
      const progress = Math.max(0, (now - start) / duration);
      if (progress >= 1) {
        stop();
        return;
      }

      const reveal = Math.min(1, Math.max(0, (progress - 0.46) / 0.42));
      const textOpacity = reveal * reveal * (3 - 2 * reveal);
      input.style.opacity = String(textOpacity);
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

  motion.addEventListener('change', stop);
  return { play, stop };
}
