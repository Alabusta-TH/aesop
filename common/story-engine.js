// =========================================================
// story-engine.js — "เครื่องเล่นนิทาน" ที่ทุกเรื่องใช้ร่วมกัน
//
// ไฟล์นิทานแต่ละเรื่อง มีแค่ 3 อย่าง:
//   1) ภาพการ์ตูน (SVG) อยู่ใน <div class="stage" id="stage">
//   2) การขยับของตัวละครเรื่องนั้น (CSS)
//   3) ข้อมูลเรื่อง  const STORY = { titleEn, defaults, scenes, quiz }
// ที่เหลือ (ข้อความ ปุ่ม เสียง คำถาม โหมดวิดีโอ) ไฟล์นี้จัดการให้หมด
// แก้ที่ไฟล์นี้ที่เดียว → ทุกเรื่องได้ของใหม่พร้อมกัน
// =========================================================

const $ = id => document.getElementById(id);
const stage = $('stage');
const scenes = STORY.scenes;
const quiz = STORY.quiz || [];
let current = 0;   // ตอนนี้อยู่ฉากไหน (เริ่มนับจาก 0)

// ---------- สร้างชิ้นส่วนหน้าเว็บที่ทุกเรื่องมีเหมือนกัน ----------
stage.insertAdjacentHTML('beforeend', `
  <div class="caption">
    <p class="th" id="text-th"></p>
    <p class="en" id="text-en"></p>
    <p class="moral" id="moral" hidden>
      <span class="m-th" id="moral-th"></span>
      <span class="m-en" id="moral-en"></span>
    </p>
  </div>
  <div class="start" id="start">
    <button id="start-btn">▶ เริ่มเล่านิทาน · Start</button>
  </div>`);

stage.insertAdjacentHTML('afterend', `
  <div class="dots" id="dots"></div>

  <section class="quiz" id="quiz" hidden>
    <p class="q-count" id="q-count"></p>
    <h2 class="q-th" id="q-th"></h2>
    <p class="q-en" id="q-en"></p>
    <div class="options" id="options"></div>
    <div class="countdown" id="countdown" hidden></div>
    <p class="feedback" id="feedback"></p>
    <p class="why" id="why"></p>
    <button id="q-next" hidden>ข้อต่อไป · Next ▶</button>
    <div class="result" id="result" hidden>
      <div class="stars" id="stars"></div>
      <p class="r-th" id="r-th"></p>
      <p class="r-en" id="r-en"></p>
      <div class="controls">
        <button id="again-story" class="soft">📖 ดูนิทานอีกครั้ง · Watch again</button>
        <button id="again-quiz">↻ ตอบอีกครั้ง · Try again</button>
      </div>
    </div>
  </section>

  <div class="controls" id="story-controls">
    <button id="back" class="soft">◀ ย้อนกลับ · Back</button>
    <button id="replay" class="soft">↻ เล่นซ้ำ · Replay</button>
    <button id="next">ถัดไป · Next ▶</button>
  </div>

  <div class="sound-row">
    <span>🔊 เสียง · Sound:</span>
    <span class="seg" id="voice-mode">
      <button data-mode="both" class="on">ไทย + English</button>
      <button data-mode="th">ไทย</button>
      <button data-mode="en">English</button>
      <button data-mode="off">ปิดเสียง · Mute</button>
    </span>
    <span class="seg"><button id="auto">⏩ เล่นต่ออัตโนมัติ · Auto: ปิด</button></span>
    <span class="seg"><button id="video-btn">📺 โหมดวิดีโอ 16:9 · Video mode</button></span>
  </div>
  <p class="note" id="voice-note" hidden></p>
  <p class="note" id="narrator"></p>`);

// สร้างจุดบอกฉาก ตามจำนวนฉากที่มี
scenes.forEach(() => $('dots').appendChild(document.createElement('span')));

// ให้การขยับเริ่มใหม่ตั้งแต่ต้น (เอาป้าย play ออก แล้วใส่กลับ)
function restart() {
  stage.classList.remove('play');
  void stage.offsetWidth;
  stage.classList.add('play');
}

// แสดงฉากที่ i
function showScene(i) {
  current = i;
  const s = scenes[i];

  // ติดป้ายบนเวที ให้ CSS รู้ว่าฉากนี้ต้องโชว์อะไร
  // (ถ้าฉากไม่ได้บอกค่าไหน ใช้ค่าเริ่มต้นจาก STORY.defaults)
  Object.keys(STORY.defaults || {}).forEach(key => {
    stage.dataset[key] = (s[key] !== undefined) ? s[key] : STORY.defaults[key];
  });
  stage.dataset.bubble = s.bubble ? s.bubble.type : 'none';
  stage.dataset.moral  = s.moral ? 'yes' : 'no';

  // ใส่ข้อความ
  $('text-th').textContent = s.th;
  $('text-en').textContent = s.en;
  if ($('bubble-th')) $('bubble-th').textContent = s.bubble ? s.bubble.th : '';
  if ($('bubble-en')) $('bubble-en').textContent = s.bubble ? s.bubble.en : '';
  $('moral').hidden = !s.moral;
  if (s.moral) { $('moral-th').textContent = s.moral.th; $('moral-en').textContent = s.moral.en; }

  // ให้นิทานแต่ละเรื่องทำอะไรเพิ่มเองได้ เช่น ย้ายลูกโป่งคำพูดไปหาคนพูด
  if (STORY.onScene) STORY.onScene(s, i);

  // อัปเดตตัวนับฉาก จุด และปุ่ม
  $('counter').textContent = `${STORY.titleEn} · ฉากที่ ${i + 1} / Scene ${i + 1} of ${scenes.length}`;
  [...$('dots').children].forEach((d, n) => d.classList.toggle('on', n === i));
  $('back').disabled = (i === 0);
  const last = i === scenes.length - 1;
  $('next').textContent = !last ? 'ถัดไป · Next ▶'
                        : quiz.length ? '❓ มาตอบคำถามกัน · Quiz ▶' : '↺ เริ่มใหม่ · Start over';

  restart();

  // เสียง (หลังจากกดปุ่ม "เริ่มเล่านิทาน" แล้วเท่านั้น)
  if (started) {
    playSfx(s);
    speakScene(i);
  }
}

// ปุ่มต่างๆ
$('next').addEventListener('click', () => {
  if (!started) startStory();                     // ยังไม่ได้กดเริ่ม → เริ่มเลย
  else if (current === scenes.length - 1) {       // ฉากสุดท้าย → ไปตอบคำถาม (หรือเริ่มใหม่)
    if (quiz.length) openQuiz(); else showScene(0);
  }
  else showScene(current + 1);
});
$('back').addEventListener('click', () => { if (current > 0) showScene(current - 1); });
$('replay').addEventListener('click', () => showScene(current));

// กดลูกศรซ้าย/ขวาบนคีย์บอร์ด ก็เปลี่ยนฉากได้
document.addEventListener('keydown', e => {
  if (!$('quiz') || !$('quiz').hidden) return;
  if (e.key === 'ArrowRight') $('next').click();
  if (e.key === 'ArrowLeft')  $('back').click();
});

// =========================================================
// เสียงอ่านนิทาน — ใช้ "เสียงพูด" ที่มีอยู่ในเครื่อง
// =========================================================
let started   = false;   // กดปุ่มเริ่มแล้วหรือยัง
let voiceMode = 'both';  // both | th | en | off
let autoPlay  = false;   // อ่านจบแล้วไปฉากถัดไปเองไหม
let speakRound = 0;      // เลขรอบการอ่าน ใช้หยุดการอ่านเก่าเมื่อเปลี่ยนฉาก
const voices = { th: null, en: null };
const canSpeak = 'speechSynthesis' in window;

// ---------- เลือก "ผู้บรรยาย": เสียงผู้หญิง ที่ฟังเป็นธรรมชาติที่สุดในเครื่อง ----------
const FEMALE = /zira|aria|jenny|michelle|emma|ava|sonia|libby|natasha|clara|samantha|karen|moira|tessa|fiona|victoria|allison|susan|serena|kanya|premwadee|achara|pattara|female|google us english/i;
const MALE = /david|mark|guy|ryan|niwat|christopher|eric|roger|steffan|daniel|andrew|brian|\bmale/i;

// ให้คะแนนแต่ละเสียง: ธรรมชาติ (Natural/Neural) ได้คะแนนสูงสุด, เป็นผู้หญิงได้เพิ่ม, ผู้ชายโดนหัก
function voiceScore(v) {
  let score = 0;
  if (/natural|neural|online/i.test(v.name)) score += 4;
  if (/premium|enhanced/i.test(v.name))      score += 3;
  if (FEMALE.test(v.name)) score += 3;
  if (MALE.test(v.name))   score -= 5;
  return score;
}

function pickVoices() {
  const all = speechSynthesis.getVoices();
  const best = lang => all
    .filter(v => v.lang.toLowerCase().startsWith(lang))
    .sort((a, b) => voiceScore(b) - voiceScore(a))[0] || null;
  voices.th = best('th');
  voices.en = best('en');
  updateNote();
}

// ถ้าเครื่องไม่มีเสียงภาษาไทย ให้ขึ้นข้อความบอก
function updateNote() {
  const note = $('voice-note');
  if (!note) return;   // อยู่ในหน้า "บทสำหรับทำเสียง" ไม่มีกล่องนี้
  if (!canSpeak) {
    note.textContent = 'เบราว์เซอร์นี้อ่านออกเสียงไม่ได้ · This browser cannot read aloud.';
    note.hidden = false;
    return;
  }
  const wantTh = voiceMode === 'both' || voiceMode === 'th';
  note.textContent = 'เครื่องนี้ไม่มีเสียงอ่านภาษาไทยในตัว จะอ่านภาษาไทยเฉพาะประโยคที่มีไฟล์เสียง MP3 — หรือลองเปิดบน iPad / Microsoft Edge · No built-in Thai voice on this device.';
  note.hidden = !(wantTh && !voices.th);

  // บอกว่าใช้เสียงใครเป็นผู้บรรยาย
  const names = [voices.th, voices.en].filter(Boolean).map(v => v.name.split(' - ')[0].replace(/^Microsoft /, ''));
  $('narrator').textContent = names.length ? '🎙️ ผู้บรรยาย · Narrator: ' + names.join(' / ') : '';
}
if (canSpeak) { pickVoices(); speechSynthesis.onvoiceschanged = pickVoices; } else updateNote();

// ถ้าเปิด "เล่นต่ออัตโนมัติ" และฉากนี้อ่านจบแล้ว → ไปฉากถัดไป
// (โหมดวิดีโอ: ฉากสุดท้ายจบแล้ว ไปคำถามต่อเลย)
let finishedRound = -1, finishedWait = 1500;
function maybeAdvance() {
  if (!autoPlay || finishedRound !== speakRound || !$('quiz').hidden) return;
  const last = current >= scenes.length - 1;
  if (last && !(isVideo() && quiz.length)) return;
  const round = speakRound;
  setTimeout(() => {
    if (!autoPlay || round !== speakRound) return;
    if (last) openQuiz(); else showScene(current + 1);
  }, last ? 3000 : finishedWait);
}

function clearReading() {
  document.querySelectorAll('.reading').forEach(el => el.classList.remove('reading'));
}

// =========================================================
// เสียงอ่านภาษาไทยจากไฟล์ MP3 (เช่น สร้างจาก Botnoi Voice)
// ถ้ามีไฟล์ → เล่นไฟล์ / ถ้ายังไม่มี → ใช้เสียงในเครื่องเหมือนเดิม
//
// ไฟล์ของแต่ละเรื่อง: stories/audio/<ชื่อเรื่อง>/th-01.mp3, th-02.mp3, ...
// ไฟล์ที่ทุกเรื่องใช้ร่วมกัน: common/audio/th-c1.mp3, th-c2.mp3, ...
// ดูรายการบท + ชื่อไฟล์: เปิดหน้านิทาน แล้วต่อท้ายลิงก์ด้วย ?script
// =========================================================
const storyName = location.pathname.split('/').pop().replace(/\.html$/, '');
const pad2 = n => String(n).padStart(2, '0');

// ประโยคที่ทุกเรื่องใช้เหมือนกัน (ตอนตอบคำถาม)
const COMMON_TH = [
  'ลองคิดดูนะ ข้อไหนถูก',
  'ถูกต้อง เก่งมาก',
  'ยังไม่ใช่ ลองใหม่นะ',
  'สุดยอด! หนูเข้าใจนิทานเรื่องนี้แล้ว',
  'เก่งมาก! เกือบเต็มแล้ว',
  'ไม่เป็นไรนะ ลองดูนิทานอีกรอบ แล้วมาตอบใหม่',
  `ตอบถูกครบทุกข้อ ได้ ${quiz.length} ดาวเลย! ขอบคุณที่ดูนิทานนะ`
];

// ประโยคภาษาไทยทั้งหมดของเรื่องนี้ เรียงตามลำดับ (ลำดับนี้ = เลขไฟล์)
function storyThaiLines() {
  const list = [];
  scenes.forEach(s => list.push(s.th));
  scenes.forEach(s => { if (s.moral) list.push(s.moral.th); });
  quiz.forEach(q => {
    list.push(q.th);
    list.push('คำตอบที่ถูกคือ ' + q.options.find(o => o.right).th);
    if (q.why) list.push(q.why.th);
  });
  return list;
}

// จับคู่ "ประโยค → ไฟล์เสียง"
const thaiFiles = new Map();
storyThaiLines().forEach((t, k) => thaiFiles.set(t, `audio/${storyName}/th-${pad2(k + 1)}.mp3`));
COMMON_TH.forEach((t, k) => thaiFiles.set(t, `../common/audio/th-c${k + 1}.mp3`));
const missingFiles = new Set();   // ไฟล์ที่ลองแล้วยังไม่มี จะได้ไม่ลองซ้ำ
const player = new Audio();       // เครื่องเล่นไฟล์เสียง (ใช้ตัวเดียว เพื่อให้ iPad ยอมเล่น)

// เตรียมรายการบรรทัดที่จะอ่าน ตามภาษาที่เลือก (ไทยทั้งหมดก่อน แล้วตามด้วยอังกฤษ)
// pairs = [{ th, en, elTh, elEn }]  — elTh/elEn คือบรรทัดบนจอที่จะไฮไลต์ (ไม่ใส่ก็ได้)
function buildLines(pairs) {
  if (!started) return [];
  const lines = [];
  if (voiceMode === 'both' || voiceMode === 'th')
    pairs.forEach(p => {
      const file = thaiFiles.get(p.th);
      const hasFile = file && !missingFiles.has(file);
      if (hasFile || (canSpeak && voices.th)) lines.push({ text: p.th, voice: voices.th, file, el: p.elTh });
    });
  if ((voiceMode === 'both' || voiceMode === 'en') && canSpeak && voices.en)
    pairs.forEach(p => lines.push({ text: p.en, voice: voices.en, el: p.elEn }));
  return lines;
}

// หยุดเสียงที่กำลังเล่นอยู่ทั้งหมด
function stopVoice() {
  if (canSpeak) speechSynthesis.cancel();
  player.onended = player.onerror = null;
  player.pause();
}

// อ่านหลายบรรทัดต่อกัน แล้วเรียก onDone เมื่ออ่านจบ
function speak(lines, onDone) {
  const round = ++speakRound;
  stopVoice();
  clearReading();

  let n = 0;
  function readNext() {
    if (round !== speakRound) return;      // มีการอ่านเรื่องใหม่แล้ว → หยุดอันเก่า
    clearReading();
    if (n >= lines.length) { if (onDone) onDone(round, lines.length); return; }
    const line = lines[n++];
    if (line.el) line.el.classList.add('reading');
    if (line.file && !missingFiles.has(line.file)) playFile(line);
    else speakWithDevice(line);
  }

  // เล่นไฟล์ MP3 — ถ้าไม่มีไฟล์ ก็เปลี่ยนไปใช้เสียงในเครื่องแทน
  function playFile(line) {
    let finished = false;
    const fallback = () => {
      if (finished) return;
      finished = true;
      missingFiles.add(line.file);
      speakWithDevice(line);
    };
    player.onended = () => { if (finished) return; finished = true; setTimeout(readNext, 400); };
    player.onerror = fallback;
    player.src = line.file;
    player.play().catch(fallback);
  }

  // อ่านด้วยเสียงในเครื่อง
  function speakWithDevice(line) {
    if (round !== speakRound) return;
    if (!canSpeak || !line.voice) { readNext(); return; }
    const u = new SpeechSynthesisUtterance(line.text);
    u.voice = line.voice;
    u.lang  = line.voice.lang;
    // ความเร็วเกือบปกติ และไม่ดัดเสียงสูง-ต่ำ → ฟังเป็นธรรมชาติกว่า
    u.rate  = (line.voice === voices.th) ? 0.9 : 0.95;
    u.pitch = 1;
    u.onend   = () => setTimeout(readNext, 400);   // เว้นจังหวะหายใจระหว่างบรรทัด
    u.onerror = readNext;
    speechSynthesis.speak(u);
  }

  setTimeout(readNext, 700);   // รอให้ภาพเริ่มขยับก่อน แล้วค่อยอ่าน
}

// อ่านฉากที่ i: เรื่องเล่า + ข้อคิด (ถ้ามี)
function speakScene(i) {
  const s = scenes[i];
  const pairs = [{ th: s.th, en: s.en, elTh: $('text-th'), elEn: $('text-en') }];
  if (s.moral) pairs.push({ th: s.moral.th, en: s.moral.en, elTh: $('moral-th'), elEn: $('moral-en') });

  speak(buildLines(pairs), (round, count) => {
    finishedRound = round;
    finishedWait  = count ? 1500 : 5000;   // ถ้าปิดเสียง ให้ดูภาพ 5 วินาที
    maybeAdvance();
  });
}

// =========================================================
// เสียงประกอบ — สร้างเสียงด้วยโค้ด ไม่ต้องใช้ไฟล์เสียง
// tone(ความถี่, เริ่มตอนวินาทีที่, ยาวกี่วินาที, ลักษณะเสียง, ความดัง)
// =========================================================
let actx = null;
function audio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  return actx;
}
function tone(freq, at, dur, type = 'sine', vol = .15) {
  const a = audio(), t = a.currentTime + at;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t); o.stop(t + dur + .05);
  return { o, t };
}
const sounds = {
  // กริ๊งๆ ไล่โน้ตขึ้น (โด มี ซอล โด)
  chime() { [523, 659, 784, 1047].forEach((f, k) => tone(f, k * .12, .5, 'triangle')); },
  // ป๊อป ตอนลูกโป่งคำพูดโผล่
  pop() { const { o, t } = tone(500, .4, .15, 'sine', .25); o.frequency.exponentialRampToValueAtTime(1100, t + .1); },
  // ตึกตักๆ เสียงฝีเท้าวิ่ง
  run() { for (let k = 0; k < 10; k++) tone(k % 2 ? 180 : 140, k * .15, .07, 'square', .05); },
  // แฮ่~ เสียงขู่ (ทุ้มสั่นๆ)
  growl() {
    const a = audio(), t = a.currentTime + .6;
    const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter();
    const wobble = a.createOscillator(), wobbleGain = a.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(95, t);
    o.frequency.linearRampToValueAtTime(60, t + 1.4);
    f.type = 'lowpass'; f.frequency.value = 450;
    wobble.frequency.value = 18; wobbleGain.gain.value = .08;
    wobble.connect(wobbleGain); wobbleGain.connect(g.gain);
    g.gain.setValueAtTime(.12, t);
    g.gain.linearRampToValueAtTime(0, t + 1.5);
    o.connect(f); f.connect(g); g.connect(a.destination);
    o.start(t); wobble.start(t); o.stop(t + 1.5); wobble.stop(t + 1.5);
  },
  // โน้ตไล่ลงช้าๆ ฟังเศร้า
  sad() { [392, 349, 311, 262].forEach((f, k) => tone(f, .3 + k * .4, .6, 'triangle')); },
  // ตอบถูก: ไล่โน้ตขึ้นเร็วๆ
  yay() { [659, 784, 1047, 1319].forEach((f, k) => tone(f, k * .09, .35, 'triangle')); },
  // ติ๊ก ตอนนับถอยหลัง
  tick() { tone(880, 0, .12, 'sine', .2); },
  // ตอบผิด: เสียง "อุ๊ย" ต่ำลง
  oops() { const { o, t } = tone(330, 0, .3, 'square', .07); o.frequency.exponentialRampToValueAtTime(165, t + .25); }
};
// นิทานแต่ละเรื่องเพิ่มเสียงประกอบของตัวเองได้ (STORY.sounds)
Object.assign(sounds, STORY.sounds || {});
// เล่นเสียงประกอบ (ถ้าเริ่มแล้ว และไม่ได้ปิดเสียง)
function sfx(name) {
  if (started && voiceMode !== 'off' && sounds[name]) sounds[name]();
}
function playSfx(s) {
  if (s.bubble) sfx('pop');
  if (s.sfx) sfx(s.sfx);
}

// ---------- ปุ่มเกี่ยวกับเสียง ----------
function startStory() {
  started = true;
  $('start').hidden = true;
  audio().resume();
  if (canSpeak) speechSynthesis.speak(new SpeechSynthesisUtterance(''));  // "ปลุก" เสียงพูด (จำเป็นบน iPad)
  // "ปลุก" เครื่องเล่นไฟล์เสียง ด้วยเสียงเงียบสั้นๆ (iPad ต้องให้กดก่อนถึงจะเล่นเสียงได้)
  player.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  player.play().catch(() => {});
  showScene(0);
}
$('start-btn').addEventListener('click', startStory);

$('voice-mode').addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  voiceMode = btn.dataset.mode;
  [...$('voice-mode').children].forEach(b => b.classList.toggle('on', b === btn));
  updateNote();
  if (!started) return;
  if ($('quiz').hidden) speakScene(current);   // อ่านฉากนี้ใหม่ด้วยภาษาที่เลือก
  else speakQuestion();                         // หรืออ่านคำถามใหม่ ถ้ากำลังตอบคำถามอยู่
});

$('auto').addEventListener('click', () => {
  autoPlay = !autoPlay;
  $('auto').classList.toggle('on', autoPlay);
  $('auto').textContent = '⏩ เล่นต่ออัตโนมัติ · Auto: ' + (autoPlay ? 'เปิด' : 'ปิด');
  maybeAdvance();   // ถ้าฉากนี้อ่านจบไปแล้ว ก็ไปต่อเลย
});

// =========================================================
// คำถามชวนคิด หลังดูนิทานจบ
// (ลำดับตัวเลือกจะสลับใหม่ทุกครั้ง เด็กจะได้ไม่จำตำแหน่ง)
// =========================================================
let qIndex = 0;        // กำลังตอบข้อไหน
let qScore = 0;        // ได้กี่ดาว (ตอบถูกในครั้งแรก)
let qMistake = false;  // ข้อนี้เคยตอบผิดไปแล้วหรือยัง
let quizRun = 0;       // เลขรอบของคำถามแบบวิดีโอ ใช้หยุดรอบเก่า
const isVideo = () => document.body.classList.contains('video');
const LABELS = [['ก', 'A'], ['ข', 'B'], ['ค', 'C'], ['ง', 'D']];

function shuffle(list) {
  return list.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
}
function setHidden(ids, hidden) { ids.forEach(id => $(id).hidden = hidden); }
const storyParts    = ['stage', 'dots', 'story-controls'];
const questionParts = ['q-count', 'q-th', 'q-en', 'options', 'feedback'];

function openQuiz() {
  quizRun++;
  setHidden(storyParts, true);
  $('quiz').hidden = false;
  $('counter').textContent = `${STORY.titleEn} · คำถามชวนคิด / Let's think`;
  qIndex = 0;
  qScore = 0;
  if (isVideo()) runVideoQuiz();   // โหมดวิดีโอ: นับถอยหลังแล้วเฉลยเอง
  else showQuestion();             // โหมดเว็บ: ให้เด็กกดตอบเอง
}

function closeQuiz() {
  quizRun++;
  $('quiz').hidden = true;
  setHidden(storyParts, false);
  showScene(0);
}

function speakQuestion() {
  const q = quiz[qIndex];
  if (q) speak(buildLines([{ th: q.th, en: q.en, elTh: $('q-th'), elEn: $('q-en') }]));
}

function showQuestion(speakIt = true) {
  const q = quiz[qIndex];
  qMistake = false;
  $('result').hidden = true;
  $('q-next').hidden = true;
  $('countdown').hidden = true;
  setHidden(questionParts, false);

  $('q-count').textContent = `ข้อ ${qIndex + 1} / ${quiz.length} · Question ${qIndex + 1} of ${quiz.length}`;
  $('q-th').textContent = q.th;
  $('q-en').textContent = q.en;
  $('feedback').textContent = '';
  $('feedback').className = 'feedback';
  $('why').textContent = '';

  // สร้างปุ่มตัวเลือก มีป้าย ก/A ข/B ค/C
  const box = $('options');
  box.innerHTML = '';
  shuffle(q.options).forEach((opt, k) => {
    const btn = document.createElement('button');
    btn.innerHTML = '<span class="o-label"><b></b><i></i></span>' +
                    '<span class="o-text"><span class="o-th"></span><span class="o-en"></span></span>';
    btn.querySelector('b').textContent = LABELS[k][0];
    btn.querySelector('i').textContent = LABELS[k][1];
    btn.querySelector('.o-th').textContent = opt.th;
    btn.querySelector('.o-en').textContent = opt.en;
    btn.dataset.right = opt.right ? 'yes' : 'no';
    btn.addEventListener('click', () => answer(btn, opt));
    box.appendChild(btn);
  });

  if (speakIt) speakQuestion();
}

// แสดงเฉลย: ปุ่มที่ถูกเป็นสีเขียว ปุ่มอื่นจางลง และขึ้นคำอธิบาย
function revealAnswer() {
  const q = quiz[qIndex];
  [...$('options').children].forEach(b => {
    b.disabled = true;
    b.classList.add(b.dataset.right === 'yes' ? 'right' : 'dim');
  });
  if (q.why) $('why').textContent = q.why.th + ' · ' + q.why.en;
}

function answer(btn, opt) {
  const fb = $('feedback');
  if (opt.right) {
    revealAnswer();
    if (!qMistake) qScore++;
    fb.textContent = 'ถูกต้อง! เก่งมาก 🎉  Correct! Well done!';
    fb.className = 'feedback good';
    sfx('yay');
    const q = quiz[qIndex];
    const pairs = [{ th: 'ถูกต้อง เก่งมาก', en: 'Correct! Well done!' }];
    if (q.why) pairs.push({ th: q.why.th, en: q.why.en });
    speak(buildLines(pairs));
    $('q-next').textContent = (qIndex < quiz.length - 1) ? 'ข้อต่อไป · Next ▶' : '⭐ ดูคะแนน · See my stars';
    $('q-next').hidden = false;
  } else {
    qMistake = true;
    btn.classList.add('wrong');
    btn.disabled = true;
    fb.textContent = 'ยังไม่ใช่ ลองใหม่นะ 💪  Not quite, try again!';
    fb.className = 'feedback bad';
    sfx('oops');
    speak(buildLines([{ th: 'ยังไม่ใช่ ลองใหม่นะ', en: 'Not quite. Try again!' }]));
  }
}

function showResult(customMsg) {
  setHidden(questionParts, true);
  $('q-next').hidden = true;
  $('countdown').hidden = true;
  $('why').textContent = '';
  $('result').hidden = false;

  // ดาว: ได้กี่ข้อก็สว่างกี่ดวง
  const stars = $('stars');
  stars.innerHTML = '';
  quiz.forEach((_, k) => {
    const star = document.createElement('span');
    star.textContent = '⭐';
    star.style.animationDelay = (k * .3) + 's';
    if (k >= qScore) star.className = 'off';
    stars.appendChild(star);
  });

  const msg = customMsg ? customMsg
    : qScore === quiz.length
    ? { th: 'สุดยอด! หนูเข้าใจนิทานเรื่องนี้แล้ว', en: 'Amazing! You really understood the story!' }
    : qScore >= 2
    ? { th: 'เก่งมาก! เกือบเต็มแล้ว', en: 'Great job! Almost perfect!' }
    : { th: 'ไม่เป็นไรนะ ลองดูนิทานอีกรอบ แล้วมาตอบใหม่', en: 'That\'s okay! Watch the story again and try once more.' };
  $('r-th').textContent = msg.th;
  $('r-en').textContent = msg.en;

  sfx(qScore >= 2 ? 'yay' : 'chime');
  speak(buildLines([{ th: msg.th, en: msg.en, elTh: $('r-th'), elEn: $('r-en') }]));
}

$('q-next').addEventListener('click', () => {
  qIndex++;
  if (qIndex < quiz.length) showQuestion();
  else showResult();
});
$('again-quiz').addEventListener('click', openQuiz);
$('again-story').addEventListener('click', closeQuiz);

// ---------- คำถามแบบวิดีโอ (สำหรับ YouTube — คนดูกดไม่ได้) ----------
// ทุกข้อ: อ่านคำถาม → "ลองคิดดูนะ" → นับถอยหลัง 5…1 → เฉลย + อธิบาย → ข้อต่อไป
const wait = ms => new Promise(done => setTimeout(done, ms));
const speakAndWait = pairs => new Promise(done => speak(buildLines(pairs), () => done()));

async function runVideoQuiz() {
  const run = quizRun;
  const alive = () => run === quizRun && !$('quiz').hidden && isVideo();

  for (qIndex = 0; qIndex < quiz.length; qIndex++) {
    const q = quiz[qIndex];
    showQuestion(false);

    // 1) อ่านคำถาม
    await speakAndWait([{ th: q.th, en: q.en, elTh: $('q-th'), elEn: $('q-en') }]);
    if (!alive()) return;

    // 2) ชวนคิด
    $('feedback').textContent = '🤔 ลองคิดดูนะ ข้อไหนถูก? · Which one is right?';
    await speakAndWait([{ th: 'ลองคิดดูนะ ข้อไหนถูก', en: 'Think about it. Which one is right?' }]);
    if (!alive()) return;

    // 3) นับถอยหลัง 5…1
    const cd = $('countdown');
    cd.hidden = false;
    for (let n = 5; n >= 1; n--) {
      cd.textContent = n;
      cd.classList.remove('tick'); void cd.offsetWidth; cd.classList.add('tick');
      sfx('tick');
      await wait(1000);
      if (!alive()) return;
    }
    cd.hidden = true;

    // 4) เฉลย
    const right = q.options.find(o => o.right);
    const rightBtn = [...$('options').children].find(b => b.dataset.right === 'yes');
    const label = rightBtn.querySelector('b').textContent + '/' + rightBtn.querySelector('i').textContent;
    revealAnswer();
    $('feedback').textContent = `✅ เฉลย ${label}: ${right.th}`;
    $('feedback').className = 'feedback good';
    sfx('yay');
    const pairs = [{ th: 'คำตอบที่ถูกคือ ' + right.th, en: 'The answer is: ' + right.en }];
    if (q.why) pairs.push({ th: q.why.th, en: q.why.en });
    await speakAndWait(pairs);
    if (!alive()) return;
    await wait(1500);
    if (!alive()) return;
  }

  // 5) ปิดท้าย: ดาวเต็ม + ขอบคุณที่ดู
  qScore = quiz.length;
  showResult({
    th: `ตอบถูกครบทุกข้อ ได้ ${quiz.length} ดาวเลย! ขอบคุณที่ดูนิทานนะ`,
    en: `Got them all right? That's ${quiz.length} stars! Thanks for watching!`
  });
}

// =========================================================
// โหมดวิดีโอ 16:9 — สำหรับอัดหน้าจอไปลง YouTube
// เปิด: กดปุ่ม 📺   ออก: กด Esc
// =========================================================
const svgEl = stage.querySelector('svg');
const normalViewBox = svgEl.getAttribute('viewBox');

function enterVideo() {
  document.body.classList.add('video');
  // เลื่อนภาพขึ้นนิดหน่อย ให้ซับไตเติลด้านล่างไม่บังเท้าตัวละคร
  svgEl.setAttribute('viewBox', STORY.videoViewBox || normalViewBox);
  // เปิดเล่นต่ออัตโนมัติ จะได้อัดได้ทีเดียวจบ
  if (!autoPlay) $('auto').click();
  if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  if (!$('quiz').hidden) openQuiz();
}

function exitVideo() {
  if (!isVideo()) return;
  document.body.classList.remove('video');
  svgEl.setAttribute('viewBox', normalViewBox);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (!$('quiz').hidden) openQuiz();
}

$('video-btn').addEventListener('click', enterVideo);
document.addEventListener('keydown', e => { if (e.key === 'Escape') exitVideo(); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) exitVideo(); });

// =========================================================
// หน้า "บทสำหรับทำเสียงภาษาไทย" — เปิดหน้านิทาน แล้วต่อท้ายลิงก์ด้วย ?script
// แสดงทุกประโยค + ชื่อไฟล์ที่ต้องตั้ง + ปุ่มคัดลอก + เช็กว่ามีไฟล์แล้วหรือยัง
// =========================================================
function showVoiceScript() {
  const title = document.querySelector('h1').textContent;
  document.body.innerHTML = '';
  const page = document.createElement('section');
  page.className = 'vs';
  page.innerHTML = `
    <a class="home" href="${storyName}.html">◀ กลับไปดูนิทาน</a>
    <h1>🎙️ บทสำหรับทำเสียงภาษาไทย</h1>
    <p class="subtitle"></p>
    <ol class="vs-steps">
      <li>เปิดเว็บสร้างเสียง (เช่น Botnoi Voice) แล้ว<b>เลือกผู้พากย์คนเดียวกันทุกไฟล์</b> เสียงจะได้ต่อเนื่อง</li>
      <li>กด <b>📋 คัดลอก</b> ทีละบรรทัด → วางในเว็บสร้างเสียง → สร้างเสียง → ดาวน์โหลดเป็น MP3</li>
      <li><b>เปลี่ยนชื่อไฟล์</b>ให้ตรงกับช่อง "ชื่อไฟล์" แล้ววางในโฟลเดอร์ที่บอกไว้ในแต่ละตาราง</li>
      <li>ไฟล์ไหนยังไม่มี นิทานจะใช้เสียงในเครื่องแทนไปก่อน ทำทีละนิดได้</li>
      <li>ถ้าแก้บทนิทานภายหลัง ต้องสร้างเสียงประโยคนั้นใหม่ด้วย</li>
    </ol>`;
  page.querySelector('.subtitle').textContent = `${title} · ${STORY.titleEn}`;
  document.body.appendChild(page);

  function addTable(heading, folder, list, fileOf) {
    const h = document.createElement('h2');
    h.textContent = heading;
    const f = document.createElement('p');
    f.className = 'vs-folder';
    f.textContent = '📁 วางไฟล์ไว้ที่: ' + folder;
    const table = document.createElement('table');
    table.innerHTML = '<tr><th>#</th><th>ชื่อไฟล์</th><th>ข้อความที่ต้องอ่าน</th><th></th><th>สถานะ</th></tr>';
    list.forEach((text, k) => {
      const file = fileOf(k);
      const tr = document.createElement('tr');
      tr.innerHTML = '<td class="vs-n"></td><td><code></code></td><td class="vs-t"></td>' +
                     '<td><button class="soft vs-copy">📋 คัดลอก</button></td><td class="vs-ok">…</td>';
      tr.querySelector('.vs-n').textContent = k + 1;
      tr.querySelector('code').textContent = file.split('/').pop();
      tr.querySelector('.vs-t').textContent = text;
      const btn = tr.querySelector('.vs-copy');
      btn.addEventListener('click', () => {
        navigator.clipboard.writeText(text).then(() => {
          btn.textContent = '✅ คัดลอกแล้ว';
          setTimeout(() => { btn.textContent = '📋 คัดลอก'; }, 1500);
        });
      });
      // เช็กว่ามีไฟล์นี้แล้วหรือยัง
      const ok = tr.querySelector('.vs-ok');
      fetch(file, { method: 'HEAD', cache: 'no-store' })
        .then(r => { ok.textContent = r.ok ? '✅ มีแล้ว' : '⬜ ยังไม่มี'; })
        .catch(() => { ok.textContent = '—'; });
      table.appendChild(tr);
    });
    page.append(h, f, table);
  }

  addTable(`ไฟล์ของเรื่องนี้ (${storyThaiLines().length} ไฟล์)`,
           `D:\\aesop\\stories\\audio\\${storyName}\\`,
           storyThaiLines(), k => `audio/${storyName}/th-${pad2(k + 1)}.mp3`);
  addTable(`ไฟล์ที่ทุกเรื่องใช้ร่วมกัน (${COMMON_TH.length} ไฟล์ — ทำครั้งเดียวพอ)`,
           'D:\\aesop\\common\\audio\\',
           COMMON_TH, k => `../common/audio/th-c${k + 1}.mp3`);
}

if (new URLSearchParams(location.search).has('script')) showVoiceScript();
else showScene(0);   // เริ่มที่ฉากแรก
