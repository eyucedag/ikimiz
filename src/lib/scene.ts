/* Bugün manzarası: günün saatine göre sahne. */

export type TimeOfDay = "sabah" | "gunduz" | "aksam" | "gece";

export function timeOfDay(d = new Date()): TimeOfDay {
  const h = d.getHours();
  if (h >= 5 && h < 10) return "sabah";
  if (h >= 10 && h < 17) return "gunduz";
  if (h >= 17 && h < 20) return "aksam";
  return "gece";
}

export const SKY: Record<
  TimeOfDay,
  {
    top: string;
    bottom: string;
    hillFar: string;
    hillNear: string;
    light: string;
  }
> = {
  sabah: {
    top: "#F7C9B6",
    bottom: "#BFE0F2",
    hillFar: "#A9C9A0",
    hillNear: "#7FAE7A",
    light: "#FFE6A8",
  },
  gunduz: {
    top: "#6FB3E8",
    bottom: "#CDE9F7",
    hillFar: "#8CC08A",
    hillNear: "#5E9E5E",
    light: "#FFF3B0",
  },
  aksam: {
    top: "#3C3B73",
    bottom: "#F2A36B",
    hillFar: "#7A6E8C",
    hillNear: "#4F4A66",
    light: "#FFB37A",
  },
  gece: {
    top: "#0E1A3A",
    bottom: "#28406E",
    hillFar: "#2E3E5C",
    hillNear: "#1F2B45",
    light: "#F4F1D0",
  },
};
