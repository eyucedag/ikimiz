import { getCalendars } from "expo-localization";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";

import { colors } from "@/components/ui";
import { diffLabel, partnerClock } from "@/lib/timezone";
import { Text } from "@/components/Text";

/** Eş farklı saat dilimindeyse: "🌍 Can için saat 03:12 · 2 saat geride 🌙" */
export function PartnerClockLine({
  name,
  timezone,
}: {
  name: string;
  timezone: string | null | undefined;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const clock = partnerClock(timezone, getCalendars()[0]?.timeZone, now);
  if (!clock) return null;
  const day =
    clock.dayShift > 0 ? " (yarın)" : clock.dayShift < 0 ? " (dün)" : "";
  return (
    <Text
      style={styles.line}
      accessibilityLabel={`${name} için saat ${clock.time}${day}, ${diffLabel(clock.diffHours)}`}
    >
      🌍 {name} için saat {clock.time}
      {day} · {diffLabel(clock.diffHours)}
      {clock.night ? " 🌙" : ""}
    </Text>
  );
}

const styles = StyleSheet.create({
  line: { fontSize: 14, color: colors.muted },
});
