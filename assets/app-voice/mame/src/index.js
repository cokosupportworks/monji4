// SPDX-License-Identifier: Apache-2.0
import Yomi from './mame-yomi.js';
import Voice from './chibi-tts-looped-cnn.js';
import English from './english.js';

const VOICES = ['yamato', 'mio', 'heart', 'michael'], SYM = [...Voice.SYM, ...English.SYM], PITCH = ['', 'L', 'H', 'F'], PEAK = 0.99, EMPTY = '読める文がありません';

// Node の fetch は file: を読めない。モジュール名を変数にするのは、ブラウザ向けのバンドラーに解決させないため。
async function bytes(url) {
  if (url.protocol === 'file:') { const name = 'node:fs/promises'; return (await import(/* webpackIgnore: true */ /* @vite-ignore */ name)).readFile(url); }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status} ${r.statusText}`);
  return r.arrayBuffer();
}
// バンドラーがモデルを見つけられるよう、new URL(文字列, import.meta.url) の形を崩さない。
const loadYomi = async () => Yomi.load(await bytes(new URL('../models/mame-yomi.bin', import.meta.url)));
const loadVoice = async () => Voice.load(await bytes(new URL('../models/chibi-tts-looped-cnn.bin', import.meta.url)));
const loadEnglish = async () => English.load(await bytes(new URL('../models/english.bin', import.meta.url)));

const SLOW = 0.25, FAST = 4;
const string = text => { if (typeof text !== 'string') throw new TypeError('文章は文字列で渡してください'); return text; };
/** plan() の結果なら文の配列、文章なら null */
function plans(text) {
  if (typeof text === 'string') return null;
  const list = [text].flat();
  if (!list.every(s => Array.isArray(s?.phrases) && s.phrases.every(p => Array.isArray(p?.moras) && p.moras.every(m => Array.isArray(m?.phonemes) && Array.isArray(m.lengths))))) throw new TypeError('文章の文字列か、plan() の結果を渡してください');
  return list;
}

function unsupported(options, names) {
  const name = names.find(n => options[n] !== undefined);
  if (name) throw new Error(`mame-tts は ${name} に対応していません`);
}

class Speaker {
  #yomi; #voice; #english;
  constructor(yomi, voice, english) { this.#yomi = yomi; this.#voice = voice; this.#english = english; }
  get voices() { return [...VOICES]; }
  get sampleRate() { return Voice.SR; }
  kana(text) { return Yomi.mark(this.#yomi.read(this.#english.mix(string(text)))); }
  /** 文章 → 文ごとの編集できる形。アクセント、高さ、長さを書きかえて stream() か speak() に渡す */
  plan(text) { return Voice.plan(this.#yomi, string(text), this.#english); }
  /** 仮名の読み → 拍の配列。plan() の句の moras と差し替えられる */
  moras(kana) {
    const k = String(kana).normalize('NFKC').replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)), m = Voice.moras(k);
    if (!k || m.map(x => x.text).join('') !== k) throw new Error(`読み ${kana} は仮名で書いてください`);
    return m;
  }
  #settings(options) {
    options ??= {};
    unsupported(options, ['durations', 'words']);
    const { voice = 0, speed = 1, pitch = 0, intonation = 1 } = options, index = typeof voice === 'number' ? voice : VOICES.indexOf(voice);
    if (!VOICES[index]) throw new Error(`声 ${voice} はありません。使える声は ${VOICES.join('、')} です`);
    if (typeof speed !== 'number' || !(speed >= SLOW && speed <= FAST)) throw new Error(`speed は ${SLOW} から ${FAST} までの数にしてください`);
    if (!Number.isFinite(pitch) || !(intonation >= 0 && intonation < Infinity)) throw new Error('pitch は数、intonation は 0 以上の数にしてください');
    return { voice: index, speed, shift: pitch * Math.LN2 / 12, range: intonation };
  }
  /** speak() と同じものを渡すと、音をできた分から順に返す */
  stream(text, options) {
    const settings = this.#settings(options), voice = this.#voice, list = plans(text) ?? Voice.each(this.#yomi, text, this.#english);
    return (function* () {
      let empty = true;
      for (const { audio } of voice.read(list, settings)) { empty = false; yield audio; }
      if (empty) throw new Error(EMPTY);
    })();
  }
  /** text は文章か、plan() の結果 (1文だけでもよい) */
  speak(text, options) {
    const settings = this.#settings(options), list = (plans(text) ?? this.plan(text)).map(s => ({ text: s.text, ...Voice.encode(s) }));
    if (!list.length) throw new Error(EMPTY);
    const parts = list.map(s => this.#voice.synth(s, settings)), audio = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0, peak = 0;
    for (const p of parts) { audio.set(p, at); at += p.length; }
    for (const x of audio) peak = Math.max(peak, Math.abs(x));
    if (peak > PEAK) for (let i = 0; i < audio.length; i++) audio[i] *= PEAK / peak;
    return { audio, sampleRate: Voice.SR, phonemes: list.map(s => ({ sentence: s.text, text: s.ids.map((id, i) => SYM[id] + PITCH[s.pitch[i]]).join(' ') })) };
  }
}

// model は chibi-runtime の load("chibi-tts") からそのまま乗り換えられるように受け取るだけで、使わない。
export async function load(model, options) {
  unsupported(options ?? {}, ['reader']);
  return new Speaker(...await Promise.all([loadYomi(), loadVoice(), loadEnglish()]));
}

// 文末の記号の決め方は chibi-runtime の layer1() に合わせる。
function finalMark(sentence) {
  const tail = sentence.normalize('NFKC').trim().match(/[^\p{Alphabetic}\p{N}_]*$/u)[0];
  return tail.includes('?') ? '?' : tail.includes('!') ? '!' : tail.trim() ? '_' : '';
}

export async function loadReader() {
  const yomi = await loadYomi();
  return { read_layer1: sentence => Voice.layer1(Yomi.phrases(yomi.read(sentence)), finalMark(sentence)) };
}

export function wav(audio, sampleRate = Voice.SR) {
  const b = new Uint8Array(44 + audio.length * 2), v = new DataView(b.buffer), put = (at, s) => { for (let i = 0; i < s.length; i++) b[at + i] = s.charCodeAt(i); };
  let peak = 1; for (const x of audio) peak = Math.max(peak, Math.abs(x));
  put(0, 'RIFF'); v.setUint32(4, 36 + audio.length * 2, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  put(36, 'data'); v.setUint32(40, audio.length * 2, true);
  for (let i = 0; i < audio.length; i++) v.setInt16(44 + i * 2, Math.round(audio[i] * 32767 / peak), true);
  return b;
}
