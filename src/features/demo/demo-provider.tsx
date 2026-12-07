"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { seedState } from "./seed";
import type { DemoState, InventoryMovement, OrderStatus, Product, Project, Show, Task } from "./model";

const STORAGE_KEY = "yew-os-demo-v1";
type DemoContextValue = {
  state: DemoState;
  ready: boolean;
  reset: () => void;
  saveProject: (project: Project) => void;
  saveTask: (task: Task) => void;
  saveShow: (show: Show) => void;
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

export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>(cloneSeed);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) setState(JSON.parse(saved) as DemoState);
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      } finally {
        setReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Keep the prototype usable if browser storage is unavailable or full.
    }
  }, [ready, state]);

  const reset = useCallback(() => {
    setState(cloneSeed());
    window.localStorage.removeItem(STORAGE_KEY);
  }, []);
  const saveProject = useCallback((project: Project) => setState((s) => ({ ...s, projects: s.projects.some((p) => p.id === project.id) ? s.projects.map((p) => p.id === project.id ? project : p) : [project, ...s.projects] })), []);
  const saveTask = useCallback((task: Task) => setState((s) => ({ ...s, tasks: s.tasks.some((t) => t.id === task.id) ? s.tasks.map((t) => t.id === task.id ? task : t) : [task, ...s.tasks] })), []);
  const saveShow = useCallback((show: Show) => setState((s) => ({ ...s, shows: s.shows.some((item) => item.id === show.id) ? s.shows.map((item) => item.id === show.id ? show : item) : [show, ...s.shows] })), []);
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
    const variant = state.products.find((p) => p.id === productId)?.variants.find((v) => v.id === variantId);
    if (!variant || !Number.isInteger(quantity) || quantity < 1) return false;
    const existing = state.cart.find((line) => line.variantId === variantId)?.quantity ?? 0;
    if (existing + quantity > variant.stock) return false;
    const cart = state.cart.some((line) => line.variantId === variantId)
      ? state.cart.map((line) => line.variantId === variantId ? { ...line, quantity: line.quantity + quantity } : line)
      : [...state.cart, { productId, variantId, quantity }];
    setState({ ...state, cart });
    return true;
  }, [state]);
  const setCartQuantity = useCallback((variantId: string, quantity: number) => {
    const product = state.products.find((p) => p.variants.some((v) => v.id === variantId));
    const variant = product?.variants.find((v) => v.id === variantId);
    if (!variant || !Number.isInteger(quantity) || quantity < 1 || quantity > variant.stock) return false;
    setState({ ...state, cart: state.cart.map((line) => line.variantId === variantId ? { ...line, quantity } : line) });
    return true;
  }, [state]);
  const removeFromCart = useCallback((variantId: string) => setState({ ...state, cart: state.cart.filter((line) => line.variantId !== variantId) }), [state]);

  const value = useMemo(() => ({ state, ready, reset, saveProject, saveTask, saveShow, saveProduct, updateOrder, setOrderStatus, adjustStock, addToCart, setCartQuantity, removeFromCart }), [state, ready, reset, saveProject, saveTask, saveShow, saveProduct, updateOrder, setOrderStatus, adjustStock, addToCart, setCartQuantity, removeFromCart]);
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const value = useContext(DemoContext);
  if (!value) throw new Error("useDemo must be used inside DemoProvider");
  return value;
}
