/* Draw the squares once. Only their brightness changes as they fade. -jedcx */
(() => {
  const field = document.createElement('div');
  field.id = 'sky';
  field.setAttribute('aria-hidden', 'true');
  document.body.prepend(field);
  const motion = document.getElementById('motion'),
    reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let on = localStorage.getItem('jedcx-motion') !== 'off' && !reduce.matches;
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


  // Pause the background while this tab is hidden. -jedcx
  function start() {
    for (const a of layers) on && !document.hidden ? a.play() : a.pause();
    if (!motion) return;
    motion.setAttribute('aria-pressed', String(on));
    motion.title = (on ? 'Pause' : 'Play') + ' background animation';
    motion.setAttribute('aria-label', motion.title);
    motion.innerHTML =
      '<svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="' +
      (on ? 'M5 4h3v12H5zm7 0h3v12h-3z' : 'M5 3l11 7-11 7z') +
      '"/></svg>';
  }
  if (motion)
    motion.onclick = () => {
      on = !on;
      localStorage.setItem('jedcx-motion', on ? 'on' : 'off');
      start();
    };
  document.addEventListener('visibilitychange', start);
  start();
})();
