import { useEffect, useState } from "react";

export type StoreSettings = {
  open: boolean;
  deliveryEnabled: boolean;
  deliveryFee: number;
  freeDeliveryMinimum: number;
  prepMinutes: number;
  deliveryMinutes: number;
  serviceablePincodes: string[];
  outOfStock: string[];
};

export const defaultSettings: StoreSettings = {
  open: true,
  deliveryEnabled: true,
  deliveryFee: 79,
  freeDeliveryMinimum: 899,
  prepMinutes: 35,
  deliveryMinutes: 30,
  serviceablePincodes: ["244001", "244002", "244221", "244102", "244103", "244104", "244105", "244106", "244107", "244108"],
  outOfStock: [],
};

const KEY = "sogno-store-settings-v1";
export function readSettings(): StoreSettings {
  try {
    const value = localStorage.getItem(KEY);
    return value ? { ...defaultSettings, ...JSON.parse(value) } : defaultSettings;
  } catch { return defaultSettings; }
}
export function saveSettings(settings: StoreSettings) {
  localStorage.setItem(KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event("sogno-settings-updated"));
}
export function useStoreSettings() {
  const [settings, setSettings] = useState<StoreSettings>(defaultSettings);
  useEffect(() => {
    setSettings(readSettings());
    const update = () => setSettings(readSettings());
    window.addEventListener("storage", update);
    window.addEventListener("sogno-settings-updated", update);
    return () => { window.removeEventListener("storage", update); window.removeEventListener("sogno-settings-updated", update); };
  }, []);
  return settings;
}
