"use client";

import * as React from "react";
import type { FulfillmentType, GeoPoint } from "@/lib/domain/types";

export interface CartEntry {
  key: string; // deterministic key for product+variant+addOns+note
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  imageUrl: string;
  unitPricePaise: number;
  addOns: { id: string; name: string; pricePaise: number }[];
  quantity: number;
  note?: string;
}

export interface SavedLocationState {
  pinCode: string;
  locality: string;
  coordinates: GeoPoint | null;
  serviceable: boolean;
  distanceKm: number;
  feePaise: number;
  minOrderPaise: number;
  zoneName?: string;
  reason?: string;
  pickupSuggested?: boolean;
}

interface CartState {
  items: CartEntry[];
  fulfillmentType: FulfillmentType;
  couponCode: string;
  giftMessage: string;
  location: SavedLocationState | null;
}

const STORAGE_KEY = "sogno_cart_v1";

function makeEntryKey(
  productId: string,
  variantId: string,
  addOnIds: string[],
  note?: string
): string {
  return `${productId}|${variantId}|${[...addOnIds].sort().join(",")}|${(note ?? "").trim()}`;
}

interface CartContextValue extends CartState {
  itemCount: number;
  localSubtotalPaise: number;
  hydrated: boolean;
  addItem: (entry: Omit<CartEntry, "key">) => void;
  updateQuantity: (key: string, quantity: number) => void;
  updateNote: (key: string, note: string) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
  setFulfillmentType: (ft: FulfillmentType) => void;
  setCouponCode: (code: string) => void;
  setGiftMessage: (msg: string) => void;
  setLocation: (loc: SavedLocationState | null) => void;
}

const CartContext = React.createContext<CartContextValue | null>(null);

const INITIAL_STATE: CartState = {
  items: [],
  fulfillmentType: "delivery",
  couponCode: "",
  giftMessage: "",
  location: null,
};

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<CartState>(INITIAL_STATE);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CartState>;
        setState({
          items: Array.isArray(parsed.items) ? parsed.items : [],
          fulfillmentType: parsed.fulfillmentType === "pickup" ? "pickup" : "delivery",
          couponCode: typeof parsed.couponCode === "string" ? parsed.couponCode : "",
          giftMessage: typeof parsed.giftMessage === "string" ? parsed.giftMessage : "",
          location: parsed.location ?? null,
        });
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      const payload = JSON.stringify(state);
      sessionStorage.setItem(STORAGE_KEY, payload);
      localStorage.setItem(STORAGE_KEY, payload);
    } catch {
      // ignore quota errors
    }
  }, [state, hydrated]);

  const addItem = React.useCallback((entry: Omit<CartEntry, "key">) => {
    const key = makeEntryKey(
      entry.productId,
      entry.variantId,
      entry.addOns.map((a) => a.id),
      entry.note
    );
    setState((prev) => {
      const idx = prev.items.findIndex((i) => i.key === key);
      if (idx >= 0) {
        const copy = [...prev.items];
        copy[idx] = {
          ...copy[idx],
          quantity: Math.min(50, copy[idx].quantity + entry.quantity),
        };
        return { ...prev, items: copy };
      }
      return { ...prev, items: [...prev.items, { ...entry, key }] };
    });
  }, []);

  const updateQuantity = React.useCallback((key: string, quantity: number) => {
    setState((prev) => ({
      ...prev,
      items:
        quantity <= 0
          ? prev.items.filter((i) => i.key !== key)
          : prev.items.map((i) =>
              i.key === key ? { ...i, quantity: Math.min(50, quantity) } : i
            ),
    }));
  }, []);

  const updateNote = React.useCallback((key: string, note: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.key === key ? { ...i, note } : i)),
    }));
  }, []);

  const removeItem = React.useCallback((key: string) => {
    setState((prev) => ({ ...prev, items: prev.items.filter((i) => i.key !== key) }));
  }, []);

  const clearCart = React.useCallback(() => {
    setState((prev) => ({ ...prev, items: [], couponCode: "", giftMessage: "" }));
  }, []);

  const itemCount = state.items.reduce((sum, i) => sum + i.quantity, 0);
  const localSubtotalPaise = state.items.reduce((sum, i) => {
    const addOnSum = i.addOns.reduce((s, a) => s + a.pricePaise, 0);
    return sum + (i.unitPricePaise + addOnSum) * i.quantity;
  }, 0);

  return (
    <CartContext.Provider
      value={{
        ...state,
        itemCount,
        localSubtotalPaise,
        hydrated,
        addItem,
        updateQuantity,
        updateNote,
        removeItem,
        clearCart,
        setFulfillmentType: (fulfillmentType) =>
          setState((p) => ({ ...p, fulfillmentType })),
        setCouponCode: (couponCode) => setState((p) => ({ ...p, couponCode })),
        setGiftMessage: (giftMessage) => setState((p) => ({ ...p, giftMessage })),
        setLocation: (location) => setState((p) => ({ ...p, location })),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = React.useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
