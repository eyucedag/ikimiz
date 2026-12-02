import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { RequirePartner } from "@/components/RequirePartner";
import { Body, Button, Field, Message, Screen } from "@/components/ui";
import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Place } from "@/lib/categoryTypes";
import { formatShortDate, parseDateInput, todayISO } from "@/lib/dates";
import { insertRow, updateGuarded } from "@/lib/db";
import { parseLatLng } from "@/lib/fileUtils";

export default function YerDuzenleEkrani() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <RequirePartner title="Yer" icon="🗺️">
      {id ? <EditPlace id={id} /> : <PlaceForm initial={null} />}
    </RequirePartner>
  );
}

function EditPlace({ id }: { id: string }) {
  const [version, setVersion] = useState(0);
  const { rows, loading } = useCoupleTable<Place>("places", { orderBy: "created_at", match: { id } });
  if (!rows[0])
    return (
      <Screen>
        <Body muted>{loading ? "Yükleniyor…" : "Yer bulunamadı; silinmiş olabilir."}</Body>
      </Screen>
    );
  return <PlaceForm key={`${rows[0].id}:${version}`} onReload={() => setVersion((v) => v + 1)} initial={rows[0]} />;
}

const fmt = (n: number) => n.toFixed(5);

function PlaceForm({ initial, onReload }: { initial: Place | null; onReload?: () => void }) {
  const guard = useEditBase(initial?.updated_at);
  const [name, setName] = useState(initial?.name ?? "");
  const [date, setDate] = useState(initial?.visited_on ? formatShortDate(initial.visited_on) : "");
  const [coords, setCoords] = useState(initial?.lat != null && initial.lng != null ? `${fmt(initial.lat)}, ${fmt(initial.lng)}` : "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState<"konum" | "ara" | "kaydet" | null>(null);

  async function suAnki() {
    setError(null);
    setInfo(null);
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return setError("Konum izni verilmedi. Konumu boş bırakabilir ya da yerin adından bulabilirsin.");
    setBusy("konum");
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords(`${fmt(pos.coords.latitude)}, ${fmt(pos.coords.longitude)}`);
      setInfo("Şu anki konumun eklendi.");
    } catch {
      setError("Konum alınamadı.");
    } finally {
      setBusy(null);
    }
  }

  async function adindanBul() {
    setError(null);
    setInfo(null);
    if (!name.trim()) return setError("Önce yerin adını yaz (ör. Kaş, Antalya).");
    setBusy("ara");
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error("izin");
      const [hit] = await Location.geocodeAsync(name.trim());
      if (!hit) throw new Error("yok");
      setCoords(`${fmt(hit.latitude)}, ${fmt(hit.longitude)}`);
      setInfo(`"${name.trim()}" için konum bulundu. Doğru değilse düzeltebilirsin.`);
    } catch (e) {
      setError(
        e instanceof Error && e.message === "izin"
          ? "Adından konum bulmak için konum izni gerekiyor. Konumu boş bırakabilirsin."
          : "Bu ad için konum bulunamadı. Şehir ve ülkeyle dene (ör. Kapadokya, Türkiye) ya da boş bırak.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function kaydet() {
    setError(null);
    if (!name.trim()) return setError("Yerin adını yaz.");
    let visited: string | null = null;
    if (date.trim()) {
      visited = parseDateInput(date);
      if (!visited) return setError("Tarihi GG.AA.YYYY biçiminde yaz (ör. 14.08.2023).");
      if (visited > todayISO()) return setError("Ziyaret tarihi gelecekte olamaz.");
    }
    const ll = parseLatLng(coords);
    if (ll === undefined) return setError("Konumu “enlem, boylam” biçiminde yaz (ör. 36.20, 29.64) ya da boş bırak.");
    setBusy("kaydet");
    const row = { name: name.trim(), visited_on: visited, lat: ll?.lat ?? null, lng: ll?.lng ?? null, note: note.trim() || null };
    const { error } = initial ? await updateGuarded("places", initial.id, row, guard.base ?? initial.updated_at) : await insertRow("places", row);
    setBusy(null);
    if (error) return setError(error);
    router.back();
  }

  return (
    <Screen>
      <Field label="Yer" value={name} onChangeText={setName} maxLength={120} placeholder="Kaş, Antalya" />
      <Field label="Ziyaret tarihi (isteğe bağlı)" value={date} onChangeText={setDate} placeholder="GG.AA.YYYY" keyboardType="numbers-and-punctuation" maxLength={10} />
      <Field
        label="Konum (isteğe bağlı)"
        value={coords}
        onChangeText={setCoords}
        placeholder="36.20180, 29.63770"
        keyboardType="numbers-and-punctuation"
        maxLength={40}
      />
      <Button title="🔎 Adından konum bul" variant="secondary" onPress={adindanBul} loading={busy === "ara"} />
      <Button title="📍 Şu an buradayım" variant="link" onPress={suAnki} loading={busy === "konum"} />
      {coords ? <Button title="Konumu kaldır" variant="link" onPress={() => setCoords("")} /> : null}
      <Message text={info} tone="success" />
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} maxLength={1000} multiline placeholder="En güzel gün batımını orada izledik" />
      <ConflictBanner visible={guard.stale} onReload={() => onReload?.()} />
      <Message text={error} />
      <Button title="Kaydet" onPress={kaydet} loading={busy === "kaydet"} />
    </Screen>
  );
}
