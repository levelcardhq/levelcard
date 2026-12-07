// "Chat with Max" text chat (OpenRouter via /api/max-chat). Works when Mira's voice credits are spent.
(function () {
  var API = location.hostname.indexOf('vercel.app') >= 0 ? '' : 'https://level-test-sigma.vercel.app';
  var btn = document.createElement('button');
  btn.type = 'button'; btn.textContent = 'Chat with Max';
  btn.style.cssText = 'position:fixed;right:16px;bottom:68px;z-index:9998;background:#5b2cf0;color:#fff;border:0;border-radius:999px;padding:12px 18px;font:600 14px Work Sans,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4)';
  document.body.appendChild(btn);
  var panel = document.createElement('div');
  panel.style.cssText = 'display:none;position:fixed;right:16px;bottom:120px;z-index:9998;width:min(340px,calc(100vw - 32px));background:#111;color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:16px;padding:12px;font:14px Work Sans,sans-serif';
  panel.innerHTML = '<div style="display:flex;justify-content:space-between;margin-bottom:8px"><b>Max, Level assistant</b><span class="mx-close" style="cursor:pointer;opacity:.7">\u2715</span></div>' +
    '<div class="mx-log" style="height:240px;overflow:auto;font-size:13px;line-height:1.4"></div>' +
    '<form class="mx-form" style="display:flex;gap:6px;margin-top:8px"><input class="mx-in" maxlength="500" placeholder="Type a message" style="flex:1;min-width:0;border-radius:8px;border:1px solid #444;background:#222;color:#fff;padding:8px"><button style="background:#5b2cf0;color:#fff;border:0;border-radius:8px;padding:8px 12px;cursor:pointer">Send</button></form>' +
    '<div style="font-size:11px;opacity:.55;margin-top:6px">Max is an AI. Please do not share private or financial details.</div>';
  document.body.appendChild(panel);
  var log = panel.querySelector('.mx-log'), inp = panel.querySelector('.mx-in'), hist = [], busy = false;
  function add(who, t) { var d = document.createElement('div'); d.style.margin = '6px 0'; d.style.opacity = who === 'me' ? '.8' : '1'; d.textContent = (who === 'me' ? 'You: ' : 'Max: ') + t; log.appendChild(d); log.scrollTop = log.scrollHeight; }
  btn.onclick = function () {
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    if (!hist.length && !log.children.length) add('max', "Hi, how are you? My name is Max. Who am I chatting with today?");
  };
  panel.querySelector('.mx-close').onclick = function () { panel.style.display = 'none'; };
  panel.querySelector('.mx-form').onsubmit = function (e) {
    e.preventDefault(); var t = inp.value.trim(); if (!t || busy) return;
    inp.value = ''; add('me', t); hist.push({ role: 'user', content: t }); busy = true;
    var msgs = hist.slice();
    if (msgs[0] && msgs[0].role === 'user') msgs.unshift({ role: 'assistant', content: "Hi, how are you? My name is Max. Who am I chatting with today?" });
    fetch(API + '/api/max-chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: msgs }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { var r = j.reply || j.error || "Max isn't available right now."; if (j.reply) hist.push({ role: 'assistant', content: r }); else hist.pop(); add('max', r); })
      .catch(function () { hist.pop(); add('max', "Max isn't available right now. You can email levelcardhq@gmail.com."); })
      .then(function () { busy = false; });
  };
})();
