import { Body, Card, Screen, Title } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';

export default function BugunEkrani() {
  const { profile, partner } = useAuth();
  return (
    <Screen>
      <Title>Bugün</Title>
      <Card>
        <Body>
          {profile?.display_name} & {partner?.display_name ?? 'eşin'} 💞
        </Body>
        <Body muted>Bugünün özeti (etkinlikler, listeler, ruh hâli) Sprint 2'de burada olacak.</Body>
      </Card>
    </Screen>
  );
}
