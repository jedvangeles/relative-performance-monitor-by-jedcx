'use strict';

// The browser uses the visitor's time zone. Use the offset on the date shown
// because daylight saving can change it between two scans. -jedcx
window.marketLocalTime = function (value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '--';

  const minutes = -date.getTimezoneOffset();
  const pad = n => String(n).padStart(2, '0');
  const hours = Math.floor(Math.abs(minutes) / 60);
  const offset = (minutes < 0 ? '-' : '+') + pad(hours) + ':' + pad(Math.abs(minutes) % 60);

  return date.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true
  }) + ' UTC' + offset;
};
