/* Draw the squares once. Only their brightness changes as they fade. -jedcx */
(() => {
  const field = document.createElement('div');
  field.id = 'sky';
  field.setAttribute('aria-hidden', 'true');
  document.body.prepend(field);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const layers = [4.8, 7.4, 10.2].map((seconds, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 760;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#53efab';
    for (let y = 0; y < 760; y += 10)
      for (let x = 0; x < 760; x += 10) {
        if (Math.random() > 0.4) continue;
        ctx.globalAlpha = 0.02 + 0.12 * Math.random();
        ctx.fillRect(x, y, 4, 4);
      }
    const layer = document.createElement('div');
    layer.style.backgroundImage = 'url(' + canvas.toDataURL() + ')';
    field.append(layer);
    return layer.animate([{ opacity: 0.08 }, { opacity: 0.93 }, { opacity: 0.08 }], {
      duration: seconds * 1000,
      iterations: Infinity,
      delay: -(i + 1) * 1390,
      easing: 'ease-in-out',
    });
  });


  // Start automatically and follow the device's motion setting. -jedcx
  function updateMotion() {
    const pause = document.hidden || reduce.matches;
    for (const layer of layers) {
      if (pause) layer.pause();
      else layer.play();
    }
  }
  document.addEventListener('visibilitychange', updateMotion);
  reduce.addEventListener('change', updateMotion);
  updateMotion();
})();
