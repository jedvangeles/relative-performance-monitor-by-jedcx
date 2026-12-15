(() => {
  const foot = document.createElement('div');
  foot.className = 'local-tools';
  foot.innerHTML =
    '<span>Local edition · Research only</span><a href="/classic/">Classic dashboard</a><button type="button">Export tables CSV</button><span role="status"></span>';
  document.body.append(foot);


  // Keep symbols that look like formulas as plain text in a spreadsheet. -jedcx
  const csv = value => {
    let s = value.replace(/\s+/g, ' ').trim();
    if (/^[=+@-]/.test(s) && !/^[-+][\d.,% $]+$/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };


  // Only include tables the user can see right now. -jedcx
  foot.querySelector('button').onclick = () => {
    const data = [...document.querySelectorAll('table')]
      .filter(t => t.getClientRects().length)
      .map(t => [...t.rows].map(r => [...r.cells].map(c => csv(c.innerText)).join(',')).join('\r\n'))
      .join('\r\n\r\n');
    if (!data) {
      foot.lastChild.textContent = 'Open a table to export it.';
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + data], { type: 'text/csv;charset=utf-8' }));
    a.download = (location.pathname.split('/')[1] || 'Performance') + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
})();
