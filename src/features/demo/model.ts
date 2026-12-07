export type TaskStatus = "To Do" | "In Progress" | "Review" | "Done";
export type Priority = "Low" | "Medium" | "High" | "Urgent";
export type OrderStatus =
  | "Pending Payment"
  | "Payment Submitted"
  | "Payment Verified"
  | "Processing"
  | "Shipped"
  | "Completed"
  | "Cancelled"
  | "Refunded";

export type Project = {
  id: string;
  name: string;
  description: string;
  status: "Planning" | "In Progress" | "On Hold" | "Completed";
  dueDate: string;
  members: string[];
};

export type Task = {
  id: string;
  title: string;
  projectId: string;
  showId?: string;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  assignee: string;
  checklist: { id: string; text: string; done: boolean }[];
  comments: string[];
};

export type Show = {
  id: string;
  name: string;
  date: string;
  time: string;
  venue: string;
  city: string;
  organizer: string;
  status: "Confirmed" | "Pending" | "Completed";
  fee: number;
  expenses: number;
  projectId: string;
  members: string[];
  documents: { label: string; url: string }[];
};

export type Variant = {
  id: string;
  sku: string;
  size: string;
  color: string;
  price: number;
  cost: number;
  stock: number;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  status: "Published" | "Draft";
  image: string;
  variants: Variant[];
};

export type OrderItem = {
  productId: string;
  variantId: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  price: number;
  quantity: number;
};

export type Order = {
  id: string;
  number: string;
  customer: string;
  email: string;
  phone: string;
  address: string;
  createdAt: string;
  status: OrderStatus;
  items: OrderItem[];
  trackingNumber?: string;
  paymentNote?: string;
};

export type InventoryMovement = {
  id: string;
  variantId: string;
  productName: string;
  sku: string;
  delta: number;
  reason: string;
  createdAt: string;
};

export type CartLine = { productId: string; variantId: string; quantity: number };

export type DemoState = {
  projects: Project[];
  tasks: Task[];
  shows: Show[];
  products: Product[];
  orders: Order[];
  movements: InventoryMovement[];
  cart: CartLine[];
};
