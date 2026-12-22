// Written by art/v4/print.mjs. Change the inks in art/v4/motifs.mjs.
export const inks = {
  honolulu: {
    g: '#d63f2c',
    a: '#0e4a4d',
    b: '#59b79b',
    c: '#ffb52b',
    d: '#f0801f',
    e: '#ffe06b',
    f: '#fff3dc',
    h: '#4a0f22'
  },
  seattle: {
    g: '#12403a',
    a: '#071f20',
    b: '#5fa08a',
    c: '#e5558f',
    d: '#a81f5e',
    e: '#f7b733',
    f: '#ffe9ea',
    h: '#3d0a2a'
  },
  tokyo: {
    g: '#24306e',
    a: '#101640',
    b: '#6f8ecb',
    c: '#ffc4d1',
    d: '#f0738f',
    e: '#ffd166',
    f: '#fff6f1',
    h: '#7a1838'
  },
  sacramento: {
    g: '#f2a51e',
    a: '#0f4a3a',
    b: '#4f9b58',
    c: '#e23a5f',
    d: '#a3173f',
    e: '#ffe47a',
    f: '#fff4df',
    h: '#4b0d2b'
  },
  'platinum-safety': {
    g: '#c3cfda',
    a: '#1c3a70',
    b: '#5f8ac6',
    c: '#e4553b',
    d: '#b23322',
    e: '#f4bd3a',
    f: '#ffffff',
    h: '#14203c'
  },
  kikaru: {
    g: '#f6bfb6',
    a: '#17564c',
    b: '#58a988',
    c: '#f0593a',
    d: '#c33426',
    e: '#ffd24a',
    f: '#fff8ec',
    h: '#3a0f2c'
  },
  asterism: {
    g: '#42246b',
    a: '#1f0f3b',
    b: '#8a68cc',
    c: '#ff8d58',
    d: '#de5a36',
    e: '#ffd75e',
    f: '#fff4e2',
    h: '#1a0b2e'
  },
  wavelet: {
    g: '#0a7384',
    a: '#053f4b',
    b: '#53c3c0',
    c: '#ffb84d',
    d: '#ee8327',
    e: '#ffe28a',
    f: '#f2fffb',
    h: '#062c35'
  }
} as const;

export type Cloth = keyof typeof inks;
export type Inks = Record<'g' | 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'h', string>;
