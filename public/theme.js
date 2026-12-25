// Studio appearance: set before the first paint, to avoid a white flash. Applications keep their own.
document.documentElement.dataset.theme = (() => { try { const t = localStorage.getItem('apparence'); return ['sombre', 'auto'].includes(t) ? t : 'clair'; } catch { return 'clair'; } })();
