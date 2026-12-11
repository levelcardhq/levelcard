// "Talk to Mira" button (Nuance Live). Open to every visitor; the token endpoint rate-limits.
(function () {
  var API_BASE = location.hostname.indexOf('vercel.app') >= 0 ? '' : 'https://level-test-sigma.vercel.app';
  var btn = document.createElement('button');
  btn.type = 'button'; btn.textContent = 'Talk to Mira';
  btn.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9999;background:#111;color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:12px 18px;font:600 14px Work Sans,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4)';
  document.body.appendChild(btn);

  var panel = document.createElement('div');
  panel.style.cssText = 'display:none;position:fixed;right:16px;bottom:70px;z-index:9999;width:min(320px,calc(100vw - 32px));background:#111;color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:16px;padding:12px;font:14px Work Sans,sans-serif';
  panel.innerHTML = '<video autoplay playsinline muted style="width:100%;border-radius:12px;background:#000;min-height:120px"></video><audio autoplay playsinline></audio>' +
    '<div class="mira-msg" style="margin:8px 0;min-height:20px;font-size:13px;opacity:.9"></div>' +
    '<div style="font-size:11px;opacity:.55;margin-bottom:6px">Mira is an AI. Your voice and camera go to Nuance Labs to run the call and may be recorded. After each call a short written summary (not the full transcript) is saved and emailed to the Level team. Don\'t share card, bank or other private details. <a href="/privacy.html?v=20261211" style="color:#d0b9ff;text-decoration:underline">Privacy notice</a>.</div>' +
    '<label style="display:flex;gap:6px;align-items:center;font-size:11px;opacity:.8;margin-bottom:4px;cursor:pointer"><input type="checkbox" class="sam-remember" style="margin:0"> Remember me on this device</label>' +
    '<div style="font-size:10px;opacity:.45;margin-bottom:8px">Off by default. Leave it off on shared devices: while it is on, anyone using this browser may be treated as you. <a href="#" class="sam-forget" style="color:#9cf">Forget my past conversations</a></div>' +
    '<button type="button" class="mira-end" style="background:#333;color:#fff;border:0;border-radius:8px;padding:8px 12px;cursor:pointer">End call</button>';
  document.body.appendChild(panel);
  var video = panel.querySelector('video'), audio = panel.querySelector('audio'), msg = panel.querySelector('.mira-msg');
  var rememberBox = panel.querySelector('.sam-remember'), forgetLink = panel.querySelector('.sam-forget');
  var conv = null, sdkP = null, timer = null;
  var REMEMBER = false;
  function freshId() { return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2)); }
  var VID = freshId(); // default: a per-visit ID, never persisted
  try {
    REMEMBER = localStorage.getItem('level_sam_remember') === '1';
    if (REMEMBER) {
      VID = localStorage.getItem('level_sam_vid') || '';
      if (!VID) { VID = freshId(); localStorage.setItem('level_sam_vid', VID); }
    }
  } catch (e) { REMEMBER = false; }
  rememberBox.checked = REMEMBER;
  rememberBox.addEventListener('change', function () {
    REMEMBER = !!rememberBox.checked;
    try {
      if (REMEMBER) { localStorage.setItem('level_sam_remember', '1'); VID = freshId(); localStorage.setItem('level_sam_vid', VID); }
      else { localStorage.removeItem('level_sam_remember'); localStorage.removeItem('level_sam_vid'); }
    } catch (e) {}
  });
  forgetLink.addEventListener('click', function (ev) {
    ev.preventDefault();
    try { fetch(API_BASE + '/api/sam-conversation', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ action: 'forget', visitor_id: VID }) }); } catch (e) {}
    try { localStorage.removeItem('level_sam_remember'); localStorage.removeItem('level_sam_vid'); } catch (e) {}
    REMEMBER = false; rememberBox.checked = false; VID = freshId();
    note('Mira has forgotten past conversations tied to this browser.');
  });
  var turns = [], liveOut = '', userDone = {}, startedAt = 0, sent = false;
  function flushOut() { if (liveOut.trim()) turns.push({ who: 'Mira', text: liveOut.trim() }); liveOut = ''; }
  function sendTranscript() {
    if (sent) return; sent = true;
    flushOut();
    var said = Object.keys(userDone).length;
    if (!said) return; // nobody spoke: nothing to send
    var secs = startedAt ? Math.round((Date.now() - startedAt) / 1000) : 0;
    var payload = JSON.stringify({ visitor_id: VID, duration_seconds: secs, page: location.href.slice(0, 200), transcript: turns.slice(0, 200) });
    try { fetch(API_BASE + '/api/sam-conversation', { method: 'POST', body: payload, headers: { 'Content-Type': 'application/json' }, keepalive: true }); } catch (e) {}
  }
  window.addEventListener('pagehide', function () { if (conv) sendTranscript(); });

  function note(t) { msg.textContent = t; }
  function loadSdk() { return sdkP || (sdkP = import('https://esm.sh/@nuancelabs/js-sdk@0.40.0')); }
  function end() { clearTimeout(timer); sendTranscript(); if (conv) { try { conv.disconnect(); } catch (e) {} conv = null; } panel.style.display = 'none'; }

  async function start() {
    turns = []; liveOut = ''; userDone = {}; startedAt = 0; sent = false;
    panel.style.display = 'block'; note('Getting Mira ready, this can take up to 30 seconds...');
    try {
      // Ask for the microphone from the tap itself so iPhone Safari shows its prompt.
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try { var st = await navigator.mediaDevices.getUserMedia({ audio: true }); st.getTracks().forEach(function (t) { t.stop(); }); }
        catch (e) { note('Mira needs your microphone. Allow it in your browser settings, then tap again.'); return; }
      }
      var sdk = await loadSdk();
      conv = sdk.createNuanceConversation({
        token: async function () {
          var r = await fetch(API_BASE + '/api/nuance-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ visitor_id: VID, remember: REMEMBER }) });
          var j = {}; try { j = await r.json(); } catch (e) {}
          if (!r.ok) { throw new Error((j.error || 'Could not start') + (j.nuance_status ? ' (' + j.nuance_status + ')' : '')); }
          return j.token;
        }
      });
      conv.onChange(function (e) {
        if (e.type === 'tracks-changed') { if (conv.avatar.videoTrack) conv.avatar.videoTrack.attach(video); if (conv.avatar.audioTrack) conv.avatar.audioTrack.attach(audio); }
        if (e.type === 'avatar-presented') { note('Mira is live. Say hello!'); conv.sendInterfaceEvent({ type: 'response.create', response: { instructions: 'Greet the visitor, say you are Mira from Level, and ask how you can help.' } }); }
        if (e.type === 'session-ended') { sendTranscript(); note('Call ended (' + e.reason + '). Tap Talk to Mira to start again.'); }
      });
      conv.onInterfaceEvent(function (e) {
        if (e.type === 'session.started') startedAt = Date.now();
        if (e.type === 'session.output_transcript.delta') liveOut += String(e.delta || '');
        if (e.type === 'session.output_audio.done') flushOut();
        if (e.type === 'session.input_transcript.done') {
          flushOut();
          var txt = String(e.transcript || '').trim();
          if (e.replaces_event_id && userDone[e.replaces_event_id] != null) { turns[userDone[e.replaces_event_id]].text = txt; userDone[e.event_id] = userDone[e.replaces_event_id]; }
          else if (txt) { turns.push({ who: 'Visitor', text: txt }); userDone[e.event_id] = turns.length - 1; }
        }
      });
      await conv.connect();
      timer = setTimeout(end, 4 * 60 * 1000); // cap each call at 4 minutes to protect credits
    } catch (err) { note("Mira isn't available right now. " + (err && err.message ? err.message : '')); console.error(err); }
  }
  btn.addEventListener('click', function () { if (panel.style.display === 'block') end(); else start(); });
  panel.querySelector('.mira-end').addEventListener('click', end);
})();
