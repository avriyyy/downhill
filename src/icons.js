const icons = {
  helmet:
    '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M2 13C1 8 4 3 11 3c3 0 6 1 8 4l5 1-2 2h-7l-3 3 4 2 6-2 1 6-11 3-4-4-5-1zm2-1 4-5 6-2-6 1-4 3zm3 2 2 2 2-2-2-2zm10 3 1 2 3-1v-2z"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 8q4 4 0 8M19 5q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  settings:
    '<path d="m10 2-1 2.4-2 .9L4.5 5l-2 3.5L4.2 11v2l-1.7 2.5 2 3.5 2.5-.3 2 .9 1 2.4h4l1-2.4 2-.9 2.5.3 2-3.5-1.7-2.5v-2l1.7-2.5-2-3.5-2.5.3-2-.9L14 2Z"/><circle cx="12" cy="12" r="3.5"/>',
  race: '<path d="m2 22 5-19"/><path fill="currentColor" stroke="none" d="M7 3q4-2 8 0t9 0l-3 12q-5 2-9 0t-8 0zm-.4 1-1 3.9 4-.6 1-3.9zm3 3.4-1 4 4 1.1 1-4zm5-3-1 4 4 1.1 1-4zm3.1 5.1-1 4.1 4.1-.3 1-4.2Z" fill-rule="evenodd"/>',
  next: '<path fill="currentColor" stroke="none" d="M0 4h6l7 8-7 8H0l7-8zm10 0h6l7 8-7 8h-6l7-8Z"/>',
  map: '<path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3zm7-3v15m6-12v15"/>',
  bike: '<circle cx="5.1" cy="16.5" r="4"/><circle cx="19.2" cy="16.5" r="4"/><path d="m5 16.5 4-8 3 8H5l10-7m-7 0 8-1 3.2 8.5M6.5 6h4m5 2-.8-4h3.6M12 16l4-8"/>',
  trophy: '<path d="M6.5 3h11v5q0 7-5.5 7T6.5 8ZM7 5H2q0 7 6 7M17 5h5q0 7-6 7m-4 3v4m-4 2h8m-6 0v-2h4v2"/>',
  pad: '<path d="M7 6h10c3 0 4 3 5 9s-4 4-6 1H8c-2 3-7 5-6-1S4 6 7 6Z"/><path d="M6 11h4m-2-2v4m7-1h.2m2.5-2h.2"/>',
  pin: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M12 23S3 14 3 9a9 9 0 0 1 18 0c0 5-9 14-9 14m0-10a4 4 0 1 0 0-8 4 4 0 1 0 0 8"/>',
  right: '<path d="m9 4 8 8-8 8"/>',
  left: '<path d="m15 4-8 8 8 8"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  bolt: '<path fill="currentColor" d="m13 2-9 12h7l-1 8 10-13h-8z"/>',
  stone: '<path d="m2 15 4-7 8-4 5 3 3 8-4 4H6zM6 8l7 4 6-5m-6 5-2 7"/>',
  check: '<path d="M3 12l6 6L21 5"/>',
}
export const icon = (id) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  icons[id] +
  '</svg>'
export function setIcons() {
  document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
}
