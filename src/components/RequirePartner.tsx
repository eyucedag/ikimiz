import { router } from "expo-router";
import type { ReactNode } from "react";

import { Body, Button, Card, Screen, Title } from "@/components/ui";
import { Text } from "@/components/Text";
import { useAuth } from "@/providers/AuthProvider";

/** Ortak alan gerektiren ekranlar: eşleşmemişse ne yapması gerektiğini anlatır. */
export function RequirePartner({
  title,
  icon,
  children,
}: {
  title: string;
  icon: string;
  children: ReactNode;
}) {
  const { paired, coupleStatus } = useAuth();
  if (paired) return <>{children}</>;
  const ended = Boolean(coupleStatus?.ended_at);
  return (
    <Screen>
      <Title>
        {icon} {title}
      </Title>
      <Card>
        <Text style={{ fontSize: 40, textAlign: "center" }}>💞</Text>
        <Body>
          {ended
            ? "Eşleşmeniz sona erdi. Ortak alanı kullanmak için eşleşmeyi geri alabilir ya da yeni bir partnerle eşleşebilirsin."
            : `${title} ortak alanınızda tutulur. Kullanmak için önce partnerinle eşleş.`}
        </Body>
        <Button
          title={ended ? "Eşleşme durumunu gör" : "Partnerle eşleş"}
          onPress={() => router.push("/eslestir")}
        />
      </Card>
    </Screen>
  );
}
