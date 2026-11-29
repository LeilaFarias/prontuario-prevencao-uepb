export async function solicitarPersistencia(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted?.()) return true;
    const concedida = await navigator.storage.persist();
    if (!concedida) {
      console.warn("[storage] persistência do IndexedDB não concedida pelo navegador");
    }
    return concedida;
  } catch (err) {
    console.warn("[storage] falha ao solicitar persistência", err);
    return false;
  }
}