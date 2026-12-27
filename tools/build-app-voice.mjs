// Rebuild the short-reading PCM bank from the bundled, licensed engine/model.
import fs from 'node:fs/promises';import path from 'node:path';import {fileURLToPath} from 'node:url';import crypto from 'node:crypto';
import {render} from '../assets/app-voice/speech.mjs';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dir=path.join(base,'assets/app-voice');
const basic='あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゔ',texts=[...basic];
for(const a of 'きぎしじちぢにひびぴみり')for(const b of 'ゃゅょ')texts.push(a+b);
texts.push(...'うぃ うぇ うぉ しぇ じぇ ちぇ てぃ でぃ とぅ どぅ ふぁ ふぃ ふぇ ふぉ ふゅ つぁ つぃ つぇ つぉ ゔぁ ゔぃ ゔぇ ゔぉ ゔゅ いぇ'.split(' '));
texts.push(...texts.map(t=>t+'ー'));for(let i=0;i<100;i++)texts.push(String(i));
const keys=[...new Set(texts.map(MonjiAppVoiceCodec.canonical))],entries={},chunks=[];let offset=0;
for(const key of keys){const result=await render(key),bytes=Buffer.alloc(result.samples.length*2);for(let i=0;i<result.samples.length;i++)bytes.writeInt16LE(Math.round(result.samples[i]*32767),i*2);entries[key]={offset,length:result.samples.length};offset+=result.samples.length;chunks.push(bytes);}
const bank=Buffer.concat(chunks);await fs.writeFile(path.join(dir,'bank.pcm'),bank);await fs.writeFile(path.join(dir,'bank.json'),JSON.stringify({version:2,engine:'mame-tts',voice:'mio',sampleRate:24000,encoding:'s16le',sha256:crypto.createHash('sha256').update(bank).digest('hex'),entries}));console.log('Built',keys.length,'short readings,',bank.length,'bytes');
