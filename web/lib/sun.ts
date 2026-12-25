/** 그날 해 뜨는 시각과 지는 시각 (자정부터 분, 한국 시간, 북위 36도 동경 127도 기준) */
export function sun(date: string): { rise: number; set: number } {
  const d = new Date(`${date}T00:00:00Z`);
  const n = Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5);
  const rad = Math.PI / 180;
  const b = ((360 / 365) * (n - 81)) * rad;
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const dec = 23.45 * Math.sin(b) * rad;
  const lat = 36 * rad;
  const cos = (Math.sin(-0.833 * rad) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
  const half = (Math.acos(cos) / rad) * 4;
  const noon = 720 + (135 - 127) * 4 - eot;
  return { rise: noon - half, set: noon + half };
}

/** 밖이 보일 만큼 밝은가 (해 뜨기 20분 전부터 지고 20분 뒤까지) */
export const isLight = (s: { rise: number; set: number }, minute: number) => minute > s.rise - 20 && minute < s.set + 20;
