var siteData = (function () {
  var loads = {};
  var newest = -Infinity;

  function stamp(body) {
    var t = Date.parse(body && body.written_at);
    if (!(t > newest)) return;
    newest = t;
    var p = new Date(t).toUTCString().split(' ');
    var text = +p[1] + ' ' + p[2] + ' ' + p[3] + ', ' + p[4].slice(0, 5) + ' UTC';
    document.querySelectorAll('[data-written]').forEach(function (el) { el.textContent = text; });
  }

  return function (name) {
    if (!loads[name]) {
      loads[name] = fetch('/data/' + name + '.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; })
        .then(function (body) { stamp(body); return body; });
    }
    return loads[name];
  };
})();
