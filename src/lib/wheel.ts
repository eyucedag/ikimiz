/*
 * Çark hesabı: dilim i, üstten saat yönünde [i·s, (i+1)·s] aralığını kaplar (s = 360/n).
 * Çark saat yönünde R derece döndüğünde üstteki işaretçinin altındaki açı -R'dir.
 */

/** Çarkın, seçilen dilimin (ortası + kayma) üste gelecek şekilde döneceği yeni toplam açı. */
export function spinTarget(
  current: number,
  index: number,
  n: number,
  jitter = 0,
  turns = 5,
): number {
  const s = 360 / n;
  const targetMod = (((360 - (index * s + s / 2) + jitter) % 360) + 360) % 360;
  const currentMod = ((current % 360) + 360) % 360;
  return current + turns * 360 + ((targetMod - currentMod + 360) % 360);
}

/** Verilen toplam açıda üstteki işaretçinin gösterdiği dilim. */
export function segmentAtPointer(rotation: number, n: number): number {
  const s = 360 / n;
  const under = ((-rotation % 360) + 360) % 360;
  return Math.floor(under / s) % n;
}
