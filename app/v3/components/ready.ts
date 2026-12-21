/** What the loader waits for. Each hero asset reports in once. */
export const ASSETS = ['type', 'backdrop', 'foreground', 'emblem'] as const;
export type Asset = (typeof ASSETS)[number];

const done = new Set<Asset>();
const subs = new Set<() => void>();

export const report = (a: Asset) => {
  done.add(a);
  subs.forEach((f) => f());
};
export const subscribeReady = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const readyCount = () => done.size;

const KEY = 'v3-intro';
/** the intro plays once per visit */
let played = false;
export const introPlayed = () => played;
export const markIntro = () => {
  played = true;
  subs.forEach((f) => f());
  try {
    sessionStorage.setItem(KEY, '1');
  } catch {}
};
export const introStored = () => {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
/** runs before first paint so returning visitors never see the intro flash */
export const skipIntroScript = `try{if(sessionStorage.getItem('${KEY}')){var s=document.createElement('style');s.textContent='.v3-load{display:none}';document.head.appendChild(s)}}catch(e){}`;
