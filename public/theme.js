// Studio appearance: set before the first paint, to avoid a white flash. Applications keep their own. Until someone chooses, it follows the computer.
document.documentElement.dataset.theme = (() => { try { const t = localStorage.getItem('apparence'); return ['sombre', 'clair'].includes(t) ? t : 'auto'; } catch { return 'auto'; } })();
