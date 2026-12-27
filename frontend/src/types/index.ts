export interface User {
  id: number;
  username: string;
  email: string;
  is_admin: boolean;
}

export interface Anime {
  id: number;
  title: string;
  description: string;
  year: number;
  episodes: number | null;
  status: 'announced' | 'ongoing' | 'finished';
  poster_url: string | null;
  created_at: string;
}

export type PostType = 'post' | 'review' | 'fanart';

export interface Post {
  id: number;
  type: PostType;
  title: string;
  content: string;
  anime_id: number | null;
  rating: number | null;
  image_url: string | null;
  author_id: number;
  created_at: string;
}

export interface Comment {
  id: number;
  content: string;
  post_id: number;
  author_id: number;
  created_at: string;
}

export interface CommentCreate {
  content: string;
}

export interface CommentUpdate {
  content: string;
}

export type ProductCategory = 'merch' | 'figure';

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  stock: number;
  category: ProductCategory;
  image_url: string | null;
  anime_id: number | null;
  is_active: boolean;
}

export interface ProductCreate {
  name: string;
  description: string;
  price: number;
  stock?: number;
  category: ProductCategory;
  image_url?: string;
  anime_id?: number;
}

export interface ProductUpdate {
  name?: string;
  description?: string;
  price?: number;
  stock?: number;
  category?: ProductCategory;
  image_url?: string;
  anime_id?: number;
  is_active?: boolean;
}

// Cart
export interface CartItem {
  id: number;
  product_id: number;
  quantity: number;
  product_name: string;
  product_price: number;
  product_image_url: string | null;
  product_stock: number;
}

export interface Cart {
  items: CartItem[];
  total_quantity: number;
  total_price: number;
}

// Orders
export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  id: number;
  product_id: number | null;
  product_name: string | null;
  quantity: number;
  price: number;
}

export interface Order {
  id: number;
  status: OrderStatus;
  total_price: number;
  created_at: string;
  items: OrderItem[];
}

export interface AdminOrder extends Order {
  user_id: number;
}
