/* ==========================================================================
   THOUGHTFUL VOICE — QUIET 1:1 EXTENSION STAGE (VANILLA JS, ZERO STATE BLEED)
   ========================================================================== */
(function () {
  'use strict';

  var win = document.getElementById('gemini-window');
  if (!win) return;

  var audioMod = document.getElementById('aesthetic-audio-module');
  var audioMain = audioMod.querySelector('.audio-main');
  var audioTimer = audioMod.querySelector('.led-timer');
  var audioPauseBtn = audioMod.querySelector('.pause-btn-aesthetic');
  var audioWaves = audioMod.querySelectorAll('.wave-bar-v12');

  var screenMod = document.getElementById('aesthetic-screen-module');
  var screenMain = screenMod.querySelector('.screen-main');
  var screenTimer = screenMod.querySelector('.led-timer');
  var screenMuteBtn = screenMod.querySelector('.mute-btn');
  var screenPauseBtn = screenMod.querySelector('.pause-btn-aesthetic');

  var lockPill = document.getElementById('tv-gemini-lock-pill');
  var lockPillLabel = lockPill.querySelector('.tv-island-label');
  var uploadNotif = document.getElementById('thoughtful-upload-notification');

  var userBubble = document.getElementById('chat-bubble-user');
  var aiBubble = document.getElementById('chat-bubble-ai');
  var aiAvatar = document.getElementById('ai-spark-avatar');
  var aiMsg = document.getElementById('ai-msg-text');
  var captureSheet = document.getElementById('capture-sheet');
  var capRecTime = document.getElementById('cap-rec-time');

  var composer = document.getElementById('gem-composer');
  var attachments = document.getElementById('gem-attachments');
  var inputLine = document.getElementById('gem-input-line');
  var modelTrigger = document.getElementById('gem-model-trigger');
  var modelLabel = document.getElementById('gem-model-label');
  var dropdownMenu = document.getElementById('gem-dropdown-menu');
  var submenuFlyout = document.getElementById('gem-submenu-flyout');
  var sendBtn = document.getElementById('gem-send-btn');

  var starBtns = win.querySelectorAll('.tv-model-star-btn');
  var sceneBtns = win.querySelectorAll('.scene-btn');

  var SCENE_MS = { 1: 10400, 2: 8600, 3: 7800 };
  var currentScene = 1;
  var autoPlaying = true;
  var sceneStart = 0;
  var timers = [];
  var waveRaf = null;
  var fileClearTimer = null;
  var recInterval = null;
  var recSeconds = 0;

  var isAudioRec = false;
  var isAudioPaused = false;
  var isScreenRec = false;
  var isScreenPaused = false;
  var isScreenMuted = false;

  var lockedModel = '4 Hydrogen';
  var lockedThinking = 'High';
  var interceptBusy = false;

  var PAUSE_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
  var PLAY_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';

  function later(ms, fn) {
    var id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
    if (waveRaf) { cancelAnimationFrame(waveRaf); waveRaf = null; }
    if (fileClearTimer) { clearTimeout(fileClearTimer); fileClearTimer = null; }
    if (recInterval) { clearInterval(recInterval); recInterval = null; }
  }

  function fmtMMSS(sec) {
    var m = String(Math.floor(sec / 60)).padStart(2, '0');
    var s = String(sec % 60).padStart(2, '0');
    return m + ':' + s;
  }

  function showDynamicIsland(actionText, modelName, thinkingLabel) {
    var html = '';
    if (actionText) html += '<span class="tv-island-action">' + actionText + '</span>';
    html += '<span class="tv-island-model">' + modelName + '</span>';
    if (thinkingLabel) {
      html += '<span class="tv-island-divider">·</span><span class="tv-island-tag">' + thinkingLabel + '</span>';
    }
    lockPillLabel.innerHTML = html;
    lockPill.classList.add('show');
  }

  function hideDynamicIsland() { lockPill.classList.remove('show'); }

  function setFiles(html, immediate) {
    if (fileClearTimer) { clearTimeout(fileClearTimer); fileClearTimer = null; }
    if (html) {
      attachments.innerHTML = html;
      void attachments.offsetHeight;
      attachments.classList.add('has-files');
    } else if (immediate || !attachments.classList.contains('has-files')) {
      attachments.classList.remove('has-files');
      attachments.innerHTML = '';
    } else {
      attachments.classList.remove('has-files');
      fileClearTimer = setTimeout(function () {
        if (!attachments.classList.contains('has-files')) {
          attachments.innerHTML = '';
        }
        fileClearTimer = null;
      }, 340);
    }
  }

  function tr(key, fallback, vars) {
    if (window.TV_I18N && typeof window.TV_I18N.t === 'function') {
      return window.TV_I18N.t(key, vars);
    }
    var out = fallback;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        out = out.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
      });
    }
    return out;
  }

  function buildWavChip(dur) {
    return (
      '<div class="gem-file-chip">' +
        '<span class="gem-file-badge">WAV</span>' +
        '<span class="gem-file-info">' +
          '<span class="gem-file-name">thoughtful_voice_48khz.wav</span>' +
          '<span class="gem-file-meta">' + tr('chipWavMeta', '{dur} · Uncompressed PCM · Local only', { dur: dur }) + '</span>' +
        '</span>' +
      '</div>'
    );
  }

  function buildWebmChip(dur) {
    return (
      '<div class="gem-file-chip">' +
        '<span class="gem-file-badge is-webm">4K</span>' +
        '<span class="gem-file-info">' +
          '<span class="gem-file-name">screen_capture_4k120.webm</span>' +
          '<span class="webm-scrub-row">' +
            '<span>00:00</span>' +
            '<span class="webm-scrub-track"><span class="webm-scrub-fill"></span><span class="webm-scrub-thumb"></span></span>' +
            '<span>' + dur + '</span>' +
            '<span class="webm-ok-tag">' + tr('chipSeekable', '· Seekable') + '</span>' +
          '</span>' +
        '</span>' +
      '</div>'
    );
  }

  function setAiBubble(visible, html, interrupted) {
    aiAvatar.classList.toggle('is-interrupted', Boolean(interrupted));
    aiMsg.classList.toggle('is-interrupted', Boolean(interrupted));
    if (html) aiMsg.innerHTML = html;
    if (visible) {
      aiBubble.classList.remove('show');
      void aiBubble.offsetWidth;
      aiBubble.classList.add('show');
    } else {
      aiBubble.classList.remove('show');
    }
  }

  function bounceComposer() {
    composer.classList.remove('impact-pop');
    void composer.offsetWidth;
    composer.classList.add('impact-pop');
  }

  function setActiveTab(n) {
    currentScene = n;
    sceneBtns.forEach(function (b) {
      var on = Number(b.getAttribute('data-scene')) === n;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      var fill = b.querySelector('.scene-bar-fill');
      if (fill) fill.style.transform = 'scaleX(0)';
    });
  }

  function startWaveAnim() {
    if (waveRaf) cancelAnimationFrame(waveRaf);
    var t0 = performance.now();
    function frame(now) {
      var t = (now - t0) * 0.0065;
      audioWaves.forEach(function (bar, i) {
        var env = 0.55 + 0.45 * Math.sin((i + 0.5) / audioWaves.length * Math.PI);
        var w = 0.5 + 0.34 * Math.sin(t * 1.45 + i * 0.85) + 0.16 * Math.cos(t * 2.7 - i * 1.3);
        var s = Math.max(0.22, Math.min(1, 0.2 + w * env * 0.82));
        bar.style.transform = 'scaleY(' + s.toFixed(3) + ')';
      });
      waveRaf = requestAnimationFrame(frame);
    }
    waveRaf = requestAnimationFrame(frame);
  }

  function freezeWaveAnim() {
    if (waveRaf) { cancelAnimationFrame(waveRaf); waveRaf = null; }
    var pts = [0.58, 0.86, 0.44, 0.96, 0.70, 0.38, 0.80, 0.54, 0.34];
    audioWaves.forEach(function (bar, i) {
      bar.style.transform = 'scaleY(' + pts[i % pts.length] + ')';
    });
  }

  function stopWaveAnim() {
    if (waveRaf) { cancelAnimationFrame(waveRaf); waveRaf = null; }
    audioWaves.forEach(function (bar) {
      bar.style.transform = 'scaleY(0.22)';
    });
  }

  function showUploadNotif(mode, descText) {
    uploadNotif.classList.remove('uploading', 'complete', 'hiding', 'pulse');
    uploadNotif.classList.add(mode);
    if (mode === 'uploading') {
      uploadNotif.innerHTML =
        '<div class="notif-header"><div class="notif-led"></div><span class="notif-label">SYS STATUS</span></div>' +
        '<div class="notif-content">' +
          '<div class="notif-icon-wrap"><div class="notif-spinner"></div></div>' +
          '<div class="notif-text"><span class="notif-title">' + tr('notifUploading', 'Uploading') + '</span><span class="notif-desc">' + (descText || 'Processing file...') + '</span></div>' +
        '</div>';
    } else {
      uploadNotif.innerHTML =
        '<div class="notif-header"><div class="notif-led"></div><span class="notif-label">SYS STATUS</span></div>' +
        '<div class="notif-content">' +
          '<div class="notif-icon-wrap"><div class="notif-check"><svg viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg></div></div>' +
          '<div class="notif-text"><span class="notif-title">' + tr('notifComplete', 'Complete') + '</span><span class="notif-desc">' + (descText || 'File sent to chat') + '</span></div>' +
        '</div>';
      uploadNotif.classList.add('pulse');
    }
    void uploadNotif.offsetHeight;
    uploadNotif.classList.add('visible');
  }

  function hideUploadNotif() { uploadNotif.classList.remove('visible'); }

  function resetModules() {
    isAudioRec = false;
    isAudioPaused = false;
    isScreenRec = false;
    isScreenPaused = false;
    isScreenMuted = false;
    recSeconds = 0;

    audioMod.className = 'aesthetic-module audio-module idle';
    screenMod.className = 'aesthetic-module screen-module idle';
    audioTimer.textContent = '00:00';
    screenTimer.textContent = '00:00';
    if (capRecTime) capRecTime.textContent = '00:00';
    audioPauseBtn.innerHTML = PAUSE_SVG;
    screenPauseBtn.innerHTML = PAUSE_SVG;
    screenMuteBtn.classList.remove('active');
    stopWaveAnim();
  }

  function resetAll() {
    clearTimers();
    resetModules();
    win.classList.remove('is-intercepting');
    hideDynamicIsland();
    hideUploadNotif();
    setFiles('', true);
    inputLine.innerHTML = '<span class="gem-placeholder">Ask Gemini</span>';
    userBubble.className = 'chat-bubble-user';
    userBubble.innerHTML = '';
    setAiBubble(false);
    captureSheet.className = 'capture-sheet';
    dropdownMenu.classList.remove('open');
    submenuFlyout.classList.remove('open');
    modelTrigger.classList.remove('is-wrong', 'is-locked-ok');
    modelLabel.textContent = lockedModel;
    composer.classList.remove('is-active-focus');
    interceptBusy = false;
  }

  function stopAutoReel() {
    autoPlaying = false;
    sceneBtns.forEach(function (b) {
      var fill = b.querySelector('.scene-bar-fill');
      if (fill) fill.style.transform = 'scaleX(0)';
    });
  }

  function playScene1() {
    resetAll();
    composer.classList.add('is-active-focus');
    inputLine.innerHTML = tr('s1SttFrame1', 'Fix the <span class="stt-typo">fix web m</span><span class="gem-caret"></span>');

    later(600, function () {
      inputLine.innerHTML = tr('s1SttFrame2', 'Fix the <span class="stt-typo">fix web m duration</span> <span class="stt-typo">blog</span> inside <span class="stt-typo">you see fact</span>…<span class="gem-caret"></span>');
    });

    later(1500, function () {
      setAiBubble(true, tr('s1LiveCut', '<strong>Live cut in mid-pause:</strong> “Sure! Here’s a blog post about facts you can see—”'), true);
    });

    later(3250, function () {
      setAiBubble(false);
      inputLine.innerHTML = '<span class="gem-placeholder">' + tr('s1RecPlaceholder', 'Recording uncompressed 48kHz WAV locally…') + '</span>';
      audioMod.classList.remove('idle');
      audioMod.classList.add('recording');
      screenMod.classList.add('disabled');
      audioTimer.textContent = '00:01';
      startWaveAnim();
    });

    later(4150, function () { audioTimer.textContent = '00:02'; });
    later(4850, function () {
      audioTimer.textContent = '00:03';
      audioMod.classList.add('paused');
      audioPauseBtn.innerHTML = PLAY_SVG;
      freezeWaveAnim();
      inputLine.innerHTML = '<span class="gem-placeholder">' + tr('s1PausePlaceholder', 'Paused mid-thought — zero interruptions.') + '</span>';
    });

    later(6050, function () {
      audioMod.classList.remove('recording', 'paused');
      audioMod.classList.add('idle');
      screenMod.classList.remove('disabled');
      audioPauseBtn.innerHTML = PAUSE_SVG;
      stopWaveAnim();
      showUploadNotif('uploading', tr('notifEncodingWav', 'Encoding 48kHz WAV...'));
    });

    later(6500, function () {
      showUploadNotif('complete', tr('notifWavAttached', 'voice_48khz.wav attached'));
      setFiles(buildWavChip('00:03'));
      inputLine.innerHTML = tr('s1DropPrompt', 'Patch this audio explanation directly.');
      bounceComposer();
    });

    later(7750, function () {
      hideUploadNotif();
      sendBtn.classList.remove('hit-press');
      void sendBtn.offsetWidth;
      sendBtn.classList.add('hit-press');
      setFiles('');
      inputLine.innerHTML = '<span class="gem-placeholder">' + tr('compPlaceholder', 'Ask Gemini') + '</span>';
      composer.classList.remove('is-active-focus');
      userBubble.className = 'chat-bubble-user show';
      userBubble.innerHTML = '<span class="user-wav-pill">WAV · 00:03</span>' + tr('s1DropPrompt', 'Patch this audio explanation directly.');
    });

    later(8350, function () {
      setAiBubble(true, tr('s1AiReply', 'Understood natively from raw audio — patching <code>fix-webm-duration</code> on the <code>Blob</code> inside <code>useEffect</code>.'), false);
    });
  }

  function playScene2() {
    resetAll();
    captureSheet.classList.add('show');
    inputLine.innerHTML = '<span class="gem-placeholder">' + tr('compPlaceholder', 'Ask Gemini') + '</span>';

    later(500, function () {
      screenMod.classList.remove('idle');
      screenMod.classList.add('recording');
      audioMod.classList.add('disabled');
      captureSheet.classList.add('locked');
      screenTimer.textContent = '00:02';
      if (capRecTime) capRecTime.textContent = '00:02';
    });

    later(1550, function () {
      captureSheet.classList.add('bug-spot');
      screenTimer.textContent = '00:05';
      if (capRecTime) capRecTime.textContent = '00:05';
    });

    later(2550, function () {
      screenTimer.textContent = '00:08';
      if (capRecTime) capRecTime.textContent = '00:08';
    });

    later(3250, function () {
      screenMod.classList.remove('recording');
      screenMod.classList.add('idle');
      audioMod.classList.remove('disabled');
      showUploadNotif('uploading', tr('notifPatchingWebm', 'Patching WebM duration...'));
      captureSheet.classList.add('fold-in');
    });

    later(3850, function () {
      captureSheet.className = 'capture-sheet';
      showUploadNotif('complete', tr('notifWebmAttached', '4K WebM attached'));
      setFiles(buildWebmChip('00:08'));
      inputLine.innerHTML = tr('s2DropPrompt', 'Fix the alignment shift I pointed to at 00:05.');
      bounceComposer();
    });

    later(5650, function () {
      hideUploadNotif();
      sendBtn.classList.remove('hit-press');
      void sendBtn.offsetWidth;
      sendBtn.classList.add('hit-press');
      setFiles('');
      inputLine.innerHTML = '<span class="gem-placeholder">' + tr('compPlaceholder', 'Ask Gemini') + '</span>';
      userBubble.className = 'chat-bubble-user show';
      userBubble.innerHTML = '<span class="user-wav-pill">4K · 00:08</span>' + tr('s2DropPrompt', 'Fix the alignment shift I pointed to at 00:05.');
    });

    later(6200, function () {
      setAiBubble(true, tr('s2AiReply', 'Seekable 4K@120FPS <code>WebM</code> dropped straight into chat — zero Loom link or re-export.'), false);
    });
  }

  function syncStars() {
    starBtns.forEach(function (btn) {
      var type = btn.getAttribute('data-item-type');
      var name = btn.getAttribute('data-item-name');
      var active = (type === 'model' && name === lockedModel) ||
                   (type === 'thinking' && name === lockedThinking);
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function triggerModelIntercept(isManual) {
    if (interceptBusy) return;
    interceptBusy = true;
    clearTimers();

    win.classList.add('is-intercepting');
    modelTrigger.classList.remove('is-locked-ok');
    modelTrigger.classList.add('is-wrong');
    modelLabel.textContent = 'Fast';
    setAiBubble(false);

    sendBtn.classList.remove('hit-press');
    void sendBtn.offsetWidth;
    sendBtn.classList.add('hit-press');

    userBubble.className = 'chat-bubble-user is-held';
    userBubble.innerHTML =
      tr('s3Prompt', 'Audit the race condition in <code>worker.ts</code> before dispatch.') +
      '<span class="held-note">' + tr('s3HeldNote', '⏸ Send held — new tab reset model to Fast') + '</span>';

    showDynamicIsland(tr('s3IslandLocking', 'Locking'), lockedModel, tr('s3IslandThinkingPrefix', 'Thinking: ') + lockedThinking);

    later(600, function () {
      dropdownMenu.classList.add('open');
      syncStars();
    });

    later(1350, function () {
      submenuFlyout.classList.add('open');
      var activeStar = win.querySelector('.tv-model-star-btn[data-item-name="' + lockedModel + '"]');
      if (activeStar) {
        activeStar.classList.remove('active');
        void activeStar.offsetWidth;
        activeStar.classList.add('active');
      }
    });

    later(2450, function () {
      dropdownMenu.classList.remove('open');
      submenuFlyout.classList.remove('open');
      modelTrigger.classList.remove('is-wrong');
      modelTrigger.classList.add('is-locked-ok');
      modelLabel.textContent = lockedModel;
      showDynamicIsland(tr('s3IslandAligned', 'Aligned'), lockedModel, lockedThinking);
    });

    later(3050, function () {
      win.classList.remove('is-intercepting');
      userBubble.className = 'chat-bubble-user show';
      userBubble.innerHTML = tr('s3Prompt', 'Audit the race condition in <code>worker.ts</code> before dispatch.');
      bounceComposer();
      setAiBubble(
        true,
        tr('s3AiReply', 'Dispatched cleanly via locked <code>{model}</code> · Thinking <code>{thinking}</code>.', {
          model: lockedModel,
          thinking: lockedThinking
        }),
        false
      );
      interceptBusy = false;
    });

    later(isManual ? 4800 : 5400, hideDynamicIsland);
  }

  function playScene3() {
    resetAll();
    modelTrigger.classList.add('is-wrong');
    modelLabel.textContent = 'Fast';
    inputLine.innerHTML = tr('s3Prompt', 'Audit the race condition in <code>worker.ts</code> before dispatch.');
    syncStars();

    later(750, function () {
      triggerModelIntercept(false);
    });
  }

  function startScene(n) {
    setActiveTab(n);
    sceneStart = performance.now();
    if (n === 1) playScene1();
    else if (n === 2) playScene2();
    else playScene3();
  }

  function tickLoop(now) {
    if (autoPlaying) {
      var dur = SCENE_MS[currentScene];
      var ratio = Math.min(1, Math.max(0, (now - sceneStart) / dur));
      var fill = win.querySelector('.scene-btn[data-scene="' + currentScene + '"] .scene-bar-fill');
      if (fill) fill.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      if (now - sceneStart >= dur) {
        startScene(currentScene >= 3 ? 1 : currentScene + 1);
      }
    }
    requestAnimationFrame(tickLoop);
  }

  /* Clicking real DJI Mic button */
  audioMain.addEventListener('click', function (e) {
    e.stopPropagation();
    stopAutoReel();
    if (isScreenRec) return;

    if (!isAudioRec) {
      resetAll();
      setActiveTab(1);
      isAudioRec = true;
      recSeconds = 0;
      audioMod.classList.remove('idle');
      audioMod.classList.add('recording');
      screenMod.classList.add('disabled');
      inputLine.innerHTML = '<span class="gem-placeholder">' + tr('s1RecPlaceholder', 'Recording uncompressed 48kHz WAV locally…') + '</span>';
      startWaveAnim();
      recInterval = setInterval(function () {
        if (!isAudioPaused) {
          recSeconds += 1;
          audioTimer.textContent = fmtMMSS(recSeconds);
        }
      }, 1000);
    } else {
      var took = fmtMMSS(Math.max(1, recSeconds));
      clearTimers();
      resetModules();
      showUploadNotif('uploading', tr('notifEncodingWav', 'Encoding 48kHz WAV...'));
      later(500, function () {
        showUploadNotif('complete', tr('notifWavAttached', 'voice_48khz.wav attached'));
        setFiles(buildWavChip(took));
        inputLine.innerHTML = tr('s1DropPrompt', 'Patch this audio explanation directly.');
        bounceComposer();
      });
      later(2500, hideUploadNotif);
    }
  });

  audioPauseBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!isAudioRec) return;
    isAudioPaused = !isAudioPaused;
    audioMod.classList.toggle('paused', isAudioPaused);
    audioPauseBtn.innerHTML = isAudioPaused ? PLAY_SVG : PAUSE_SVG;
    if (isAudioPaused) {
      freezeWaveAnim();
      inputLine.innerHTML = '<span class="gem-placeholder">' + tr('s1PauseManual', 'Paused mid-thought — click ▶ to resume.') + '</span>';
    } else {
      startWaveAnim();
      inputLine.innerHTML = '<span class="gem-placeholder">' + tr('s1RecPlaceholder', 'Recording uncompressed 48kHz WAV locally…') + '</span>';
    }
  });

  /* Clicking real Retro CRT TV Screen button */
  screenMain.addEventListener('click', function (e) {
    e.stopPropagation();
    stopAutoReel();
    if (isAudioRec) return;

    if (!isScreenRec) {
      resetAll();
      setActiveTab(2);
      isScreenRec = true;
      recSeconds = 0;
      screenMod.classList.remove('idle');
      screenMod.classList.add('recording');
      audioMod.classList.add('disabled');
      captureSheet.classList.add('show', 'locked');
      inputLine.innerHTML = '<span class="gem-placeholder">' + tr('s2RecPlaceholder', 'Recording 4K@120FPS screen + mic…') + '</span>';
      later(900, function () {
        if (isScreenRec) captureSheet.classList.add('bug-spot');
      });
      recInterval = setInterval(function () {
        if (!isScreenPaused) {
          recSeconds += 1;
          var t = fmtMMSS(recSeconds);
          screenTimer.textContent = t;
          if (capRecTime) capRecTime.textContent = t;
        }
      }, 1000);
    } else {
      var took = fmtMMSS(Math.max(1, recSeconds));
      clearTimers();
      resetModules();
      showUploadNotif('uploading', tr('notifPatchingWebm', 'Patching WebM duration...'));
      captureSheet.classList.add('fold-in');
      later(550, function () {
        captureSheet.className = 'capture-sheet';
        showUploadNotif('complete', tr('notifWebmAttached', '4K WebM attached'));
        setFiles(buildWebmChip(took));
        inputLine.innerHTML = tr('s2DropPromptManual', 'Fix the alignment shift shown in this recording.');
        bounceComposer();
      });
      later(2700, hideUploadNotif);
    }
  });

  screenMuteBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!isScreenRec) return;
    isScreenMuted = !isScreenMuted;
    screenMuteBtn.classList.toggle('active', isScreenMuted);
    inputLine.innerHTML = isScreenMuted
      ? '<span class="gem-placeholder">' + tr('s2MutePlaceholder', 'Mic muted — screen capture still rolling…') + '</span>'
      : '<span class="gem-placeholder">' + tr('s2RecPlaceholder', 'Recording 4K@120FPS screen + mic…') + '</span>';
  });

  screenPauseBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!isScreenRec) return;
    isScreenPaused = !isScreenPaused;
    screenMod.classList.toggle('paused', isScreenPaused);
    screenPauseBtn.innerHTML = isScreenPaused ? PLAY_SVG : PAUSE_SVG;
  });

  /* Clicking real Model Trigger & Stars */
  modelTrigger.addEventListener('click', function (e) {
    e.stopPropagation();
    stopAutoReel();
    if (currentScene !== 3) {
      resetAll();
      setActiveTab(3);
      inputLine.innerHTML = 'Audit the race condition in <code>worker.ts</code> before dispatch.';
    } else {
      clearTimers();
    }
    var open = dropdownMenu.classList.toggle('open');
    submenuFlyout.classList.toggle('open', open);
    syncStars();
  });

  starBtns.forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      stopAutoReel();
      var type = btn.getAttribute('data-item-type');
      var name = btn.getAttribute('data-item-name');
      if (type === 'model') lockedModel = name;
      else lockedThinking = name;
      syncStars();
      modelLabel.textContent = lockedModel;
      modelTrigger.classList.remove('is-wrong');
      modelTrigger.classList.add('is-locked-ok');
    });
  });

  sendBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    stopAutoReel();
    if (currentScene !== 3) {
      resetAll();
      setActiveTab(3);
      inputLine.innerHTML = 'Audit the race condition in <code>worker.ts</code> before dispatch.';
    }
    dropdownMenu.classList.remove('open');
    submenuFlyout.classList.remove('open');
    triggerModelIntercept(true);
  });

  sceneBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      autoPlaying = true;
      startScene(Number(btn.getAttribute('data-scene')));
    });
  });

  /* Real Captures Switcher */
  var segBtns = document.querySelectorAll('.seg-btn');
  var galImg = document.getElementById('gallery-img');
  var galTitle = document.getElementById('gallery-title');
  var galDesc = document.getElementById('gallery-desc');

  var captures = {
    walkman: {
      src: 'screenshots/recording-demo-new-button.gif',
      alt: 'Thoughtful Voice DJI Mic & retro CRT TV buttons injected in AI chat',
      title: 'Tactile Retro-Industrial Modules',
      desc: 'The exact DJI Mic ceramic mesh audio button and dual-antenna CRT TV screen recorder shown above, running live inside Gemini and ChatGPT.'
    },
    minimalist: {
      src: 'screenshots/recording-demo.gif',
      alt: 'Thoughtful Voice minimalist recording UI mode inside chat interface',
      title: 'Minimalist Native-Look Mode',
      desc: 'Prefer understated controls? Toggle Minimalist UI in one click while keeping the same raw WAV, 4K@120FPS capture, pause, and live mute engine.'
    },
    archive: {
      src: 'screenshots/popup-interface.gif',
      alt: 'Thoughtful Voice cassette archive popup with local recording history and URL jump',
      title: 'Local Cassette Archive & Origin Jump',
      desc: 'Every clip stays in Chrome local storage. Replay past takes, re-insert any recording into a new prompt, or jump straight back to the originating chat URL.'
    }
  };

  segBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = captures[btn.getAttribute('data-cap')];
      if (!item || !galImg) return;
      segBtns.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      galImg.src = item.src;
      galImg.alt = item.alt;
      galTitle.textContent = item.title;
      galDesc.textContent = item.desc;
    });
  });

  /* Technical Manual Tabs */
  var manualTabs = document.querySelectorAll('.manual-tab');
  var manualPanels = document.querySelectorAll('.manual-panel');

  manualTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      var id = tab.getAttribute('data-panel');
      manualTabs.forEach(function (t) { t.classList.toggle('active', t === tab); });
      manualPanels.forEach(function (p) { p.classList.toggle('active', p.id === id); });
    });
  });

  function refreshVisibleTextsOnLangChange() {
    modelLabel.textContent = modelTrigger.classList.contains('is-wrong') ? 'Fast' : lockedModel;

    if (lockPill.classList.contains('show')) {
      if (win.classList.contains('is-intercepting')) {
        showDynamicIsland(tr('s3IslandLocking', 'Locking'), lockedModel, tr('s3IslandThinkingPrefix', 'Thinking: ') + lockedThinking);
      } else {
        showDynamicIsland(tr('s3IslandAligned', 'Aligned'), lockedModel, lockedThinking);
      }
    }

    if (isAudioRec) {
      inputLine.innerHTML = '<span class="gem-placeholder">' + (
        isAudioPaused
          ? tr('s1PauseManual', 'Paused mid-thought — click ▶ to resume.')
          : tr('s1RecPlaceholder', 'Recording uncompressed 48kHz WAV locally…')
      ) + '</span>';
    } else if (isScreenRec) {
      inputLine.innerHTML = '<span class="gem-placeholder">' + (
        isScreenMuted
          ? tr('s2MutePlaceholder', 'Mic muted — screen capture still rolling…')
          : tr('s2RecPlaceholder', 'Recording 4K@120FPS screen + mic…')
      ) + '</span>';
    }
  }

  /* Boot */
  syncStars();
  if (window.TV_I18N && typeof window.TV_I18N.onChange === 'function') {
    window.TV_I18N.onChange(function () {
      refreshVisibleTextsOnLangChange();
    });
  }
  startScene(1);
  requestAnimationFrame(tickLoop);
})();
