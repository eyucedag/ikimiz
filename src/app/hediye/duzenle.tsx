import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { RequirePartner } from "@/components/RequirePartner";
import { Body, Button, Field, Message, Screen } from "@/components/ui";
import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Gift } from "@/lib/categoryTypes";
import { insertRow, updateGuarded } from "@/lib/db";
import { normalizeUrl, parsePrice } from "@/lib/format";

export default function HediyeDuzenleEkrani() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <RequirePartner title="Hediye fikri" icon="🎁">
      {id ? <EditGift id={id} /> : <GiftForm initial={null} />}
    </RequirePartner>
  );
}

function EditGift({ id }: { id: string }) {
  const [version, setVersion] = useState(0);
  const { rows, loading } = useCoupleTable<Gift>("gifts", { orderBy: "created_at", match: { id } });
  if (!rows[0])
    return (
      <Screen>
        <Body muted>{loading ? "Yükleniyor…" : "Fikir bulunamadı; silinmiş olabilir."}</Body>
      </Screen>
    );
  return <GiftForm key={`${rows[0].id}:${version}`} onReload={() => setVersion((v) => v + 1)} initial={rows[0]} />;
}

function priceText(v: number | null) {
  if (v === null) return "";
  return Number(v).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
}

function GiftForm({ initial, onReload }: { initial: Gift | null; onReload?: () => void }) {
  const guard = useEditBase(initial?.updated_at);
  const [name, setName] = useState(initial?.name ?? "");
  const [desc, setDesc] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(priceText(initial?.price ?? null));
  const [url, setUrl] = useState(initial?.url ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function kaydet() {
    if (!name.trim()) return setError("Hediyenin adını yaz.");
    const p = parsePrice(price);
    if (p === undefined) return setError("Fiyatı sayı olarak yaz (ör. 1.250 ya da 499,90).");
    const link = normalizeUrl(url);
    if (link === undefined) return setError("Bağlantı geçerli değil (ör. https://…).");
    setBusy(true);
    const row = { name: name.trim(), description: desc.trim() || null, price: p, url: link };
    const { error } = initial ? await updateGuarded("gifts", initial.id, row, guard.base ?? initial.updated_at) : await insertRow("gifts", row);
    setBusy(false);
    if (error) return setError(error);
    router.back();
  }

  return (
    <Screen>
      <Field label="Hediye" value={name} onChangeText={setName} maxLength={120} placeholder="Polaroid fotoğraf makinesi" />
      <Field label="Açıklama (isteğe bağlı)" value={desc} onChangeText={setDesc} maxLength={1000} multiline placeholder="Rengi, bedeni, nereden alınacağı…" />
      <Field label="Fiyat, TL (isteğe bağlı)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" maxLength={16} placeholder="1.250" />
      <Field
        label="Bağlantı (isteğe bağlı)"
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={2000}
        placeholder="https://…"
      />
      <ConflictBanner visible={guard.stale} onReload={() => onReload?.()} />
      <Message text={error} />
      <Button title="Kaydet" onPress={kaydet} loading={busy} />
      <Body muted>Hediye fikirleri partnerine bildirim olarak gitmez; yine de bu alanı ikiniz de görebilirsiniz.</Body>
    </Screen>
  );
}
