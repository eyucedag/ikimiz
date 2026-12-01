import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { todayISO } from "@/lib/dates";
import { errorMessage, supabase } from "@/lib/supabase";

/**
 * Kullanıcının ve çiftin verilerini (KVKK veri taşınabilirliği) JSON dosyası olarak
 * hazırlar ve paylaşma penceresini açar (Dosyalar'a kaydet, e-posta vb.).
 * Fotoğraflar dosyaya gömülmez; depodaki yolları yazılır.
 */
export async function exportMyData(): Promise<string | null> {
  const { data, error } = await supabase.rpc("export_my_data");
  if (error) return errorMessage(error);
  try {
    const file = new File(Paths.cache, `ikimiz-verilerim-${todayISO()}.json`);
    if (file.exists) file.delete();
    file.create();
    file.write(JSON.stringify(data, null, 2));
    if (!(await Sharing.isAvailableAsync()))
      return "Bu cihazda paylaşma desteklenmiyor.";
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      dialogTitle: "Verilerini kaydet",
    });
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
