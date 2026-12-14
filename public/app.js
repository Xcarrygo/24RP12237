document.querySelectorAll('[data-search]').forEach((input) => {
  const id = input.dataset.search;
  const table = document.getElementById(id);
  if (!table) return;
  const rows = [...table.querySelectorAll('tbody tr')];
  const pill = document.querySelector('[data-count="' + id + '"]');
  const run = () => {
    const q = input.value.trim().toLowerCase();
    let shown = 0;
    rows.forEach((r) => {
      const hit = !q || r.textContent.toLowerCase().includes(q);
      r.style.display = hit ? '' : 'none';
      if (hit) shown++;
    });
    if (pill) pill.textContent = shown + ' shown / ' + rows.length + ' total';
  };
  input.addEventListener('input', run);
});
