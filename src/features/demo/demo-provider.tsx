"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { seedState } from "./seed";
import type { Contact, DemoState, InventoryMovement, OrderStatus, Product, Project, Resource, Show, Song, Task, WorkspaceOptions } from "./model";
import type { TagOptions } from "@/features/workspace/team-projection";
import { clearShowPhotos, deleteShowPhotos } from "./show-photo-store";

export const LEGACY_STORAGE_KEY = "yew-os-demo-v1";
const CATALOG_STORAGE_KEY = "yew-os-catalog-v1";
const catalogChanged = "yew-os-catalog-change";
const STORE_ORDER_STORAGE_KEY = "yew-os-sample-order-status-v1";
type SampleOrderStatus = Pick<DemoState["orders"][number], "id" | "status" | "trackingNumber">;
const sampleOrderIds = new Set(seedState.orders.map(({ id }) => id));

function publicCatalog(products: Product[]): Product[] {
  return products.filter((product) => product.status === "Published").map((product) => ({
    ...product, variants: product.variants.map((variant) => ({ ...variant, cost: 0 })),
  }));
}
type SharedWorkspace = { shows: Show[]; contacts: Contact[]; songs: Song[]; tags: TagOptions | null };
type OptionRename = { group: "cities" | "positions" | "banks" | "showTypes"; from: string; to: string };

type DemoContextValue = {
  state: DemoState;
  ready: boolean;
  connected: boolean;
  saveError: string;
  reset: () => Promise<void>;
  saveProject: (project: Project) => void;
  saveTask: (task: Task) => void;
  deleteProject: (id: string) => void;
  deleteTask: (id: string) => void;
  saveSong: (song: Song) => Promise<boolean>;
  saveShow: (show: Show) => Promise<boolean>;
  deleteShow: (show: Show) => Promise<boolean>;
  updateShow: (id: string, patch: Partial<Omit<Show, "id">>) => Promise<boolean>;
  saveContact: (contact: Contact) => Promise<boolean>;
  deleteContact: (id: string) => Promise<boolean>;
  saveResource: (resource: Resource) => void;
  saveOptions: (options: WorkspaceOptions, rename?: OptionRename) => void;
  saveProduct: (product: Product) => void;
  updateOrder: (id: string, patch: Partial<DemoState["orders"][number]>) => void;
  setOrderStatus: (id: string, status: OrderStatus) => void;
  adjustStock: (variantId: string, delta: number, reason: string) => boolean;
  addToCart: (productId: string, variantId: string, quantity: number) => boolean;
  setCartQuantity: (variantId: string, quantity: number) => void;
  removeFromCart: (variantId: string) => void;
};

const DemoContext = createContext<DemoContextValue | null>(null);
const cloneSeed = (): DemoState => JSON.parse(JSON.stringify(seedState)) as DemoState;

function readCatalog(): Product[] | null {
  try {
    const saved = window.localStorage.getItem(CATALOG_STORAGE_KEY);
    return saved ? JSON.parse(saved) as Product[] : null;
  } catch {
    return null;
  }
}

function mergeById<T extends { id: string }>(older: T[], newer: T[]) {
  const rows = new Map(older.map((row) => [row.id, row]));
  for (const row of newer) rows.set(row.id, row);
  return [...rows.values()];
}

function readLegacyWorkspace(): Partial<DemoState> {
  try {
    return JSON.parse(window.localStorage.getItem(LEGACY_STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function normalizeSongs(songs: Song[]) {
  return songs.map((raw) => {
    const { minutes, ...song } = raw as Song & { minutes?: number };
    return { ...song, seconds: song.seconds ?? Math.round((minutes ?? 0) * 60) };
  }).filter(({ id, name, seconds }) => /^[a-zA-Z0-9_-]{1,100}$/.test(id)
    && typeof name === "string" && name.trim() && name.length <= 500
    && Number.isInteger(seconds) && seconds >= 1 && seconds <= 5999);
}

export function DemoProvider({ children, workspace, isolatedStore = false }: {
  children: ReactNode;
  workspace?: SharedWorkspace;
  isolatedStore?: boolean;
}) {
  const [shared] = useState(workspace);
  const connected = Boolean(shared);
  const storageKey = connected ? "yew-os-admin-v1" : isolatedStore ? "yew-os-store-v1" : LEGACY_STORAGE_KEY;
  const [state, setState] = useState<DemoState>(() => {
    const initial = cloneSeed();
    return shared ? { ...initial, shows: shared.shows, contacts: shared.contacts,
      options: { ...initial.options, ...shared.tags, songs: shared.songs.length ? shared.songs : initial.options.songs } } : initial;
  });
  const [saveError, setSaveError] = useState("");
  const [catalog, setCatalog] = useState<Product[] | null>(null);
  const [sampleOrderStatus, setSampleOrderStatus] = useState<SampleOrderStatus[]>([]);
  const writes = useRef<Promise<unknown>>(Promise.resolve());

  const persist = useCallback(<T,>(mode: string, data: unknown): Promise<T | undefined> => {
    const write = writes.current.then(async () => {
      try {
        const response = await fetch("/api/workspace", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, data }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        setSaveError("");
        return result.saved as T;
      } catch (error) {
        setSaveError(error instanceof Error ? error.message : "Workspace save failed");
        return undefined;
      }
    });
    writes.current = write;
    return write;
  }, []);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!workspace || workspace === shared) return;
    const timer = window.setTimeout(() => {
      setState((current) => ({ ...current, shows: workspace.shows, contacts: workspace.contacts,
        options: { ...current.options, positions: workspace.tags?.positions ?? current.options.positions,
          optionColors: { ...current.options.optionColors, ...workspace.tags?.optionColors },
          songs: mergeById(current.options.songs, workspace.songs) } }));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [shared, workspace]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(storageKey)
          ?? (connected ? window.localStorage.getItem(LEGACY_STORAGE_KEY) : null);
        if (saved) {
          const parsed = JSON.parse(saved) as DemoState & { legacyMerged?: boolean };
          const defaults = cloneSeed();
          const contacts = (parsed.contacts ?? defaults.contacts).map((contact) => ({ ...contact, phone: String(contact.phone ?? "").replace(/\D/g, "").slice(0, 10), accountNumber: String(contact.accountNumber ?? "").replace(/\D/g, "").slice(0, 10) }));
          const oldOptions = parsed.options;
          const shows = (parsed.shows ?? []).map((raw) => {
            const show = raw as Omit<Show, "status"> & { status: Show["status"] | "Pending"; description?: string };
            const seedShow = defaults.shows.find((item) => item.id === show.id);
            return {
              ...show,
              showType: show.showType === undefined ? seedShow?.showType ?? null : show.showType,
              durationMinutes: show.durationMinutes ?? null,
              setlist: show.setlist ?? [],
              time: show.time ?? "",
              soundCheckTime: show.soundCheckTime ?? "",
              notes: show.notes ?? show.description ?? "",
              venueMapUrl: show.venueMapUrl ?? "",
              venueMapName: show.venueMapName ?? show.venueMapUrl ?? "",
              hotelMapUrl: show.hotelMapUrl ?? "",
              hotelMapName: show.hotelMapName ?? show.hotelMapUrl ?? "",
              status: show.status === "Pending" ? "To Be Confirmed" as const : show.status,
              members: Array.isArray(show.members) ? show.members.map((member) => (
                member === "Dan" && seedShow && !contacts.some((contact) => contact.name === member)
                  && contacts.some((contact) => contact.id === "c-dan") ? "c-dan" : member
              )) : [],
              photoIds: show.photoIds ?? [],
            };
          });
          const legacy = connected && !parsed.legacyMerged ? readLegacyWorkspace() : {};
          const localSongs = mergeById(normalizeSongs(legacy.options?.songs ?? []),
            normalizeSongs(oldOptions?.songs ?? defaults.options.songs));
          const songs = shared ? mergeById(localSongs, shared.songs) : localSongs;
          if (shared && !shared.tags && oldOptions) {
            void persist<boolean>("initialize-tags", { positions: oldOptions.positions ?? defaults.options.positions,
              optionColors: { positions: oldOptions.optionColors?.positions, cities: oldOptions.optionColors?.cities } });
          }
          if (shared) {
            const existing = new Set(shared.songs.map(({ id }) => id));
            const missing = localSongs.filter((song) => !existing.has(song.id));
            for (let start = 0; start < missing.length; start += 500) {
              void persist<boolean>("import-songs", missing.slice(start, start + 500));
            }
          }
          if (isolatedStore) setCatalog(readCatalog());
          setState({
            ...defaults,
            ...parsed,
            contacts: shared?.contacts ?? contacts,
            shows: shared?.shows ?? shows,
            projects: mergeById(legacy.projects ?? [], parsed.projects ?? defaults.projects),
            tasks: mergeById(legacy.tasks ?? [], parsed.tasks ?? defaults.tasks),
            products: mergeById(legacy.products ?? [], parsed.products ?? defaults.products),
            orders: mergeById(legacy.orders ?? [], parsed.orders ?? defaults.orders),
            movements: mergeById(legacy.movements ?? [], parsed.movements ?? defaults.movements),
            resources: mergeById(legacy.resources ?? [], parsed.resources ?? defaults.resources),
            options: {
              cities: oldOptions?.cities ?? defaults.options.cities,
              positions: shared?.tags?.positions ?? oldOptions?.positions ?? defaults.options.positions,
              banks: oldOptions?.banks ?? defaults.options.banks,
              showTypes: oldOptions?.showTypes ?? defaults.options.showTypes,
              showDurations: oldOptions?.showDurations ?? defaults.options.showDurations,
              defaultShowTeam: oldOptions?.defaultShowTeam ?? defaults.options.defaultShowTeam,
              optionColors: { ...oldOptions?.optionColors, ...shared?.tags?.optionColors },
              songs,
            },
          });
        }
      } catch {
        window.localStorage.removeItem(storageKey);
      } finally {
        setReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [connected, isolatedStore, persist, shared, storageKey]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(connected ? { ...state, shows: [], contacts: [], legacyMerged: true } : state));
    } catch {
      // Keep the prototype usable if browser storage is unavailable or full.
    }
  }, [connected, ready, state, storageKey]);

  useEffect(() => {
    if (!connected || !ready) return;
    try {
      window.localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(publicCatalog(state.products)));
      const statuses = state.orders.filter(({ id }) => sampleOrderIds.has(id))
        .map(({ id, status, trackingNumber }) => ({ id, status, trackingNumber }));
      window.localStorage.setItem(STORE_ORDER_STORAGE_KEY, JSON.stringify(statuses));
      window.dispatchEvent(new Event(catalogChanged));
    } catch {
      // The storefront can continue using the existing catalog.
    }
  }, [connected, ready, state.orders, state.products]);

  useEffect(() => {
    if (!isolatedStore) return;
    const refresh = () => {
      setCatalog(readCatalog());
      try {
        setSampleOrderStatus(JSON.parse(window.localStorage.getItem(STORE_ORDER_STORAGE_KEY) ?? "[]"));
      } catch {
        setSampleOrderStatus([]);
      }
    };
    const timer = window.setTimeout(refresh, 0);
    const onStorage = (event: StorageEvent) => {
      if (event.key === CATALOG_STORAGE_KEY || event.key === STORE_ORDER_STORAGE_KEY) refresh();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener(catalogChanged, refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(catalogChanged, refresh);
    };
  }, [isolatedStore]);

  const reset = useCallback(async () => {
    if (connected) {
      setState((current) => {
        const defaults = cloneSeed();
        return { ...defaults, shows: current.shows, contacts: current.contacts, options: { ...defaults.options, songs: current.options.songs } };
      });
      return;
    }
    setState(cloneSeed());
    window.localStorage.removeItem(storageKey);
    await clearShowPhotos();
  }, [connected, storageKey]);
  const saveProject = useCallback((project: Project) => setState((s) => ({ ...s, projects: s.projects.some((p) => p.id === project.id) ? s.projects.map((p) => p.id === project.id ? project : p) : [project, ...s.projects] })), []);
  const saveTask = useCallback((task: Task) => setState((s) => ({ ...s, tasks: s.tasks.some((t) => t.id === task.id) ? s.tasks.map((t) => t.id === task.id ? task : t) : [task, ...s.tasks] })), []);
  const deleteProject = useCallback((id: string) => setState((current) => ({
    ...current,
    projects: current.projects.filter((project) => project.id !== id),
    tasks: current.tasks.map((task) => task.projectId === id ? { ...task, projectId: "" } : task),
    shows: connected ? current.shows : current.shows.map((show) => show.projectId === id ? { ...show, projectId: "" } : show),
  })), [connected]);
  const deleteTask = useCallback((id: string) => setState((current) => ({
    ...current, tasks: current.tasks.filter((task) => task.id !== id),
  })), []);
  const saveSong = useCallback(async (song: Song) => {
    const saved = connected ? await persist<Song>("song", song) : song;
    if (!saved) return false;
    setState((current) => ({ ...current, options: { ...current.options,
      songs: mergeById(current.options.songs, [saved]) } }));
    return true;
  }, [connected, persist]);
  const saveShow = useCallback(async (show: Show) => {
    const saved = connected ? await persist<Show>("save", show) : show;
    if (!saved) return false;
    setState((current) => ({ ...current, shows: current.shows.some((item) => item.id === saved.id)
      ? current.shows.map((item) => item.id === saved.id ? saved : item) : [saved, ...current.shows] }));
    return true;
  }, [connected, persist]);
  const deleteShow = useCallback(async (show: Show) => {
    if (connected && !await persist<boolean>("delete-show", { id: show.id })) return false;
    try {
      if (show.photoIds.length) await deleteShowPhotos(show.photoIds);
    } catch {
      setSaveError(connected
        ? "Show removed from the workspace. Try deleting again to finish removing images from this browser."
        : "Could not remove the show images from this browser. Try again.");
      return false;
    }
    setSaveError("");
    setState((current) => ({
      ...current,
      shows: current.shows.filter((item) => item.id !== show.id),
      tasks: current.tasks.map((task) => task.showId === show.id ? { ...task, showId: undefined } : task),
    }));
    return true;
  }, [connected, persist]);
  const updateShow = useCallback(async (id: string, patch: Partial<Omit<Show, "id">>) => {
    const saved = connected ? await persist<Show>("patch", { ...patch, id }) : undefined;
    if (connected && !saved) return false;
    setState((current) => ({ ...current, shows: current.shows.map((show) =>
      show.id === id ? saved ?? { ...show, ...patch } : show) }));
    return true;
  }, [connected, persist]);
  const saveContact = useCallback(async (contact: Contact) => {
    const saved = connected ? await persist<Contact>("contact", contact) : contact;
    if (!saved) return false;
    setState((current) => ({ ...current, contacts: current.contacts.some((item) => item.id === saved.id)
      ? current.contacts.map((item) => item.id === saved.id ? saved : item) : [saved, ...current.contacts] }));
    return true;
  }, [connected, persist]);
  const deleteContact = useCallback(async (id: string) => {
    const savedKeys = connected ? await persist<string[]>("delete-contact", { id }) : undefined;
    if (connected && !savedKeys) return false;
    setState((current) => {
      const name = current.contacts.find((contact) => contact.id === id)?.name;
      const uniqueName = name && !current.contacts.some((contact) =>
        contact.id !== id && (contact.id === name || contact.name === name));
      const removedKeys = new Set(savedKeys ?? (uniqueName ? [id, name] : [id]));
      return {
        ...current,
        contacts: current.contacts.filter((contact) => contact.id !== id),
        shows: current.shows.map((show) => show.members.some((member) => removedKeys.has(member))
          ? { ...show, members: show.members.filter((member) => !removedKeys.has(member)) } : show),
        options: { ...current.options, defaultShowTeam: current.options.defaultShowTeam.filter((member) => !removedKeys.has(member)) },
      };
    });
    return true;
  }, [connected, persist]);
  const saveResource = useCallback((resource: Resource) => setState((s) => ({ ...s, resources: s.resources.some((item) => item.id === resource.id) ? s.resources.map((value) => value.id === resource.id ? resource : value) : [resource, ...s.resources] })), []);
  const saveOptions = useCallback((options: WorkspaceOptions, rename?: OptionRename) => {
    const s = state;
    const types = new Map(options.showTypes.map((type) => [type.name.toLowerCase(), type]));
    const shows = s.shows.map((show) => {
      if (rename?.group === "cities" && show.city === rename.from) return { ...show, city: rename.to };
      if (!show.showType) return show;
      const name = show.showType.name.toLowerCase();
      const renamed = rename?.group === "showTypes" && name === rename.from.toLowerCase();
      const type = types.get(renamed ? rename.to.toLowerCase() : name);
      return type && (type.name !== show.showType.name || type.color !== show.showType.color) ? { ...show, showType: type } : show;
    });
    const contacts = rename?.group === "positions" || rename?.group === "banks" ? s.contacts.map((contact) => {
      if (rename.group === "banks" && contact.bankName === rename.from) return { ...contact, bankName: rename.to };
      if (rename.group === "positions" && contact.roles.includes(rename.from)) {
        return { ...contact, roles: [...new Set(contact.roles.map((role) => role === rename.from ? rename.to : role))] };
      }
      return contact;
    }) : s.contacts;
    if (connected) {
      if (options.positions !== s.options.positions || options.optionColors?.positions !== s.options.optionColors?.positions ||
        options.optionColors?.cities !== s.options.optionColors?.cities) {
        void persist<boolean>("tags", { positions: options.positions,
          optionColors: { positions: options.optionColors?.positions, cities: options.optionColors?.cities } });
      }
      setState((current) => ({ ...current, options }));
      shows.forEach((show, index) => {
        if (show !== s.shows[index]) void updateShow(show.id, { city: show.city, showType: show.showType });
      });
      contacts.forEach((contact, index) => {
        if (contact !== s.contacts[index]) void saveContact(contact);
      });
    } else {
      setState((current) => ({ ...current, options, shows, contacts }));
    }
  }, [connected, persist, saveContact, state, updateShow]);
  const saveProduct = useCallback((product: Product) => setState((s) => ({ ...s, products: s.products.some((item) => item.id === product.id) ? s.products.map((item) => item.id === product.id ? product : item) : [product, ...s.products] })), []);
  const updateOrder = useCallback((id: string, patch: Partial<DemoState["orders"][number]>) => setState((s) => ({ ...s, orders: s.orders.map((order) => order.id === id ? { ...order, ...patch } : order) })), []);
  const setOrderStatus = useCallback((id: string, status: OrderStatus) => setState((s) => ({ ...s, orders: s.orders.map((order) => order.id === id ? { ...order, status } : order) })), []);
  const adjustStock = useCallback((variantId: string, delta: number, reason: string) => {
    const product = state.products.find((p) => p.variants.some((v) => v.id === variantId));
    const variant = product?.variants.find((v) => v.id === variantId);
    if (!product || !variant || !Number.isInteger(delta) || delta === 0 || variant.stock + delta < 0) return false;
    const movement: InventoryMovement = { id: crypto.randomUUID(), variantId, productName: product.name, sku: variant.sku, delta, reason, createdAt: new Date().toISOString() };
    setState({ ...state, products: state.products.map((p) => p.id !== product.id ? p : { ...p, variants: p.variants.map((v) => v.id === variantId ? { ...v, stock: v.stock + delta } : v) }), movements: [movement, ...state.movements] });
    return true;
  }, [state]);
  const addToCart = useCallback((productId: string, variantId: string, quantity: number) => {
    const variant = (catalog ?? state.products).find((p) => p.id === productId)?.variants.find((v) => v.id === variantId);
    if (!variant || !Number.isInteger(quantity) || quantity < 1) return false;
    const existing = state.cart.find((line) => line.variantId === variantId)?.quantity ?? 0;
    if (existing + quantity > variant.stock) return false;
    const cart = state.cart.some((line) => line.variantId === variantId)
      ? state.cart.map((line) => line.variantId === variantId ? { ...line, quantity: line.quantity + quantity } : line)
      : [...state.cart, { productId, variantId, quantity }];
    setState({ ...state, cart });
    return true;
  }, [catalog, state]);
  const setCartQuantity = useCallback((variantId: string, quantity: number) => {
    const product = (catalog ?? state.products).find((p) => p.variants.some((v) => v.id === variantId));
    const variant = product?.variants.find((v) => v.id === variantId);
    if (!variant || !Number.isInteger(quantity) || quantity < 1 || quantity > variant.stock) return false;
    setState({ ...state, cart: state.cart.map((line) => line.variantId === variantId ? { ...line, quantity } : line) });
    return true;
  }, [catalog, state]);
  const removeFromCart = useCallback((variantId: string) => setState({ ...state, cart: state.cart.filter((line) => line.variantId !== variantId) }), [state]);

  const exposedState = useMemo(() => {
    if (!catalog && !sampleOrderStatus.length) return state;
    const statuses = new Map(sampleOrderStatus.map((order) => [order.id, order]));
    return { ...state, products: catalog ?? state.products, orders: state.orders.map((order) => {
      const update = statuses.get(order.id);
      return update ? { ...order, status: update.status, trackingNumber: update.trackingNumber } : order;
    }) };
  }, [catalog, sampleOrderStatus, state]);
  const value = useMemo(() => ({ state: exposedState, ready, connected, saveError, reset, saveProject, saveTask, deleteProject, deleteTask, saveSong, saveShow, deleteShow, updateShow, saveContact, deleteContact, saveResource, saveOptions, saveProduct, updateOrder, setOrderStatus, adjustStock, addToCart, setCartQuantity, removeFromCart }), [exposedState, ready, connected, saveError, reset, saveProject, saveTask, deleteProject, deleteTask, saveSong, saveShow, deleteShow, updateShow, saveContact, deleteContact, saveResource, saveOptions, saveProduct, updateOrder, setOrderStatus, adjustStock, addToCart, setCartQuantity, removeFromCart]);
  return <DemoContext.Provider value={value}>{saveError && <div role="alert" className="notice">{saveError}</div>}{children}</DemoContext.Provider>;
}

export function useDemo() {
  const value = useContext(DemoContext);
  if (!value) throw new Error("useDemo must be used inside DemoProvider");
  return value;
}
