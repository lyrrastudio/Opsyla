// Apparence du studio : posée avant le premier affichage, pour éviter un éclair blanc. Les applications gardent la leur.
document.documentElement.dataset.theme = (() => { try { const t = localStorage.getItem('apparence'); return ['sombre', 'auto'].includes(t) ? t : 'clair'; } catch { return 'clair'; } })();
