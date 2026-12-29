// A focus ring for the state maps (report-map.html) that no neighbor covers.
// Each state is an SVG <a>, and SVG paints later shapes over earlier ones, so
// part of a state's own focus outline can sit under the state next to it.
// Moving the state to the end of the map would change the Tab order, so this
// draws one ring over the whole map instead and moves it to the focused state
// (WCAG 2.4.12 and 2.4.13). Without it, the browser's own outline still shows.
(function () {
  // A page can include several maps; one run covers them all.
  if (window.sgMapFocus) return;
  window.sgMapFocus = true;
  const NS = 'http://www.w3.org/2000/svg';
  const PAD = 4;

  document.querySelectorAll('svg.report-map').forEach(function (svg) {
    const ring = document.createElementNS(NS, 'rect');
    ring.setAttribute('class', 'report-map-focus');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('pointer-events', 'none');
    ring.setAttribute('vector-effect', 'non-scaling-stroke');
    ring.setAttribute('stroke-width', '3');
    ring.setAttribute('rx', '2');
    ring.setAttribute('visibility', 'hidden');
    ring.style.stroke = 'var(--bs-link-color)';
    svg.appendChild(ring);

    svg.addEventListener('focusin', function (event) {
      const link = event.target.closest('a');
      if (!link || !link.matches(':focus-visible')) return;
      const box = link.getBBox();
      ring.setAttribute('x', box.x - PAD);
      ring.setAttribute('y', box.y - PAD);
      ring.setAttribute('width', box.width + PAD * 2);
      ring.setAttribute('height', box.height + PAD * 2);
      ring.setAttribute('visibility', 'visible');
    });
    svg.addEventListener('focusout', function () {
      ring.setAttribute('visibility', 'hidden');
    });
  });
})();
