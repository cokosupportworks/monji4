export interface SpeakOptions {
  /** 声の名前か番号。0 = "yamato"（既定）、1 = "mio"、2 = "heart"、3 = "michael" */
  voice?: "yamato" | "mio" | "heart" | "michael" | number;
  /** 話す速さ。0.25〜4。1 が標準で、大きいほど速い */
  speed?: number;
  /** 全体の高さのずれ（半音）。0 が標準 */
  pitch?: number;
  /** 抑揚の倍率。1 が標準で、0 にすると一本調子になる */
  intonation?: number;
}

/** 1拍。英語では1音素 */
export interface Mora {
  readonly text: string;
  readonly phonemes: string[];
  /** 高さのずれ（半音）。0 が標準。声の出ない音では使わない */
  pitch: number;
  /** phonemes と同じ順の、長さの倍率。0.001〜50。1 が標準 */
  lengths: number[];
  /** 息だけの音にするか。null なら自動。か・さ・た・は・ぱ行の「い」「う」の段だけに効く */
  devoiced: boolean | null;
}

/** アクセント句。英語では1語 */
export interface Phrase {
  /** 何拍目の後で声が下がるか。0 なら下がらない。英語では null で、変えても効かない */
  accent: number | null;
  /** 後ろに間を入れるか。英語と、文の最後の句では、変えても効かない */
  pause: boolean;
  /** 間の長さの倍率。0.001〜120。1 が標準 */
  pauseLength: number;
  moras: Mora[];
}

/** 1文。JSON にして保存できる */
export interface SentencePlan {
  text: string;
  /** 英語の文なら true */
  en?: true;
  phrases: Phrase[];
  /** 文末の記号。日本語の文だけにある */
  end?: string;
  /** 声のモデルに渡す音素の番号。英語の文だけにあり、書きかえずに残す。語（phrases）や音素（moras）の数は変えられない */
  ids?: number[];
  /** ids と同じ順の、強勢の番号。英語の文だけにあり、書きかえずに残す */
  pitch?: number[];
}

export interface Speech {
  /** モノラルの音声。大きさは ±0.99 以内 */
  audio: Float32Array;
  sampleRate: number;
  phonemes: { sentence: string; text: string }[];
}

export interface Speaker {
  readonly voices: string[];
  readonly sampleRate: number;
  /** 片仮名の読み。英単語も片仮名にする。' は音が下がる位置、/ はアクセント句の境目、_ は間 */
  kana(text: string): string;
  /** 文章を、アクセント・高さ・長さを書きかえられる形にする。そのまま speak() に渡すと、文章を渡したときと同じ音になる */
  plan(text: string): SentencePlan[];
  /** 仮名の読みを拍に分ける。句の moras を差し替えて、読み間違いを直すのに使う */
  moras(kana: string): Mora[];
  /**
   * 文章か plan() の結果を読み上げ、音をできた分から順に返す。つなげて再生する。
   * 全部できる前に鳴らすので、音量は speak() の0.8倍にし、±0.99 を超えないように抑える。文章の頭の無音は短くする
   */
  stream(text: string | SentencePlan | SentencePlan[], options?: SpeakOptions | null): Generator<Float32Array, void, unknown>;
  /** 文章か plan() の結果を文ごとに読み上げ、つないで返す。読める文がなければ例外を投げる */
  speak(text: string | SentencePlan | SentencePlan[], options?: SpeakOptions | null): Speech;
}

/** chibi-tts の ja-l1-1 形式。母音は無声化していない */
export interface Layer1 { symbols: string[]; pitch: number[] }

/** chibi-runtime の load("chibi-tts", { reader }) に渡せる読み手 */
export interface SentenceReader { read_layer1(sentence: string): Layer1 }

/** 読みと声のモデルを読み込む。引数は chibi-runtime と書き方をそろえるためのもの。model は何を渡しても同じモデルを使い、reader は渡せない */
export declare function load(model?: string, options?: { reader?: undefined } | null): Promise<Speaker>;

/** 読みのモデルだけを読み込む。英単語は片仮名にせず、1文字ずつ読む */
export declare function loadReader(): Promise<SentenceReader>;

/** 音声を 16bit モノラルの WAV ファイルの中身にする。戻り値は Uint8Array（TypeScript 5.7 以降では Uint8Array<ArrayBuffer>） */
export declare function wav(audio: Float32Array, sampleRate?: number): ReturnType<Uint8ArrayConstructor["of"]>;
