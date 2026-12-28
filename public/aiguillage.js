// The studio used to live at the root: its old links (/#app, /#/page) still lead to it. The page's own anchors start with "voir-", which no application id can.
(() => {
  const suivre = () => { if (location.hash.length > 1 && !location.hash.startsWith('#voir-')) location.replace(`/studio${location.search}${location.hash}`); };
  suivre(); addEventListener('hashchange', suivre);
})();
