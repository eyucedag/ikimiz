import { useState } from "react";

import { Body, Button, Field, Message, Screen, Title } from "@/components/ui";
import { errorMessage, supabase } from "@/lib/supabase";

export default function SifremiUnuttumEkrani() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function gonder() {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim()))
      return setError("Geçerli bir e-posta adresi girin.");
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setLoading(false);
    if (error) return setError(errorMessage(error));
    setDone(true);
  }

  return (
    <Screen>
      <Title>Parolanı sıfırla</Title>
      <Body muted>
        Hesabının e-posta adresini gir, sana parola sıfırlama bağlantısı
        gönderelim.
      </Body>
      <Field
        label="E-posta"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        editable={!done}
      />
      <Message text={error} />
      <Message
        tone="success"
        text={
          done
            ? "Bağlantı gönderildi. Gelen kutunu (ve spam klasörünü) kontrol et."
            : null
        }
      />
      {!done && (
        <Button title="Bağlantı gönder" onPress={gonder} loading={loading} />
      )}
    </Screen>
  );
}
