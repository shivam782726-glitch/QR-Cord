import { createClient } from "@supabase/supabase-js";

export const categories = ["All", "Starters", "Mains", "Drinks", "Desserts"];
export const defaultMenuCategories = categories.slice(1);
export const defaultRestaurantSettings = {
  restaurant_name: "Juniper & Stone",
  logo_url: "",
  whatsapp_number: "",
};

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabaseClient =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

export const sampleMenu = [
  {
    id: 1,
    name: "Whipped ricotta",
    category: "Starters",
    description: "Grilled sourdough, wildflower honey, cracked pepper",
    price: 320,
    image_url:
      "https://images.unsplash.com/photo-1482049016688-2d3e1b311543?auto=format&fit=crop&w=900&q=85",
    is_vegetarian: true,
    is_available: true,
  },
  {
    id: 2,
    name: "Burrata & heirloom tomato",
    category: "Starters",
    description: "Stone fruit, basil oil, toasted pistachio",
    price: 420,
    image_url:
      "https://images.unsplash.com/photo-1608039829572-78524f79c4c7?auto=format&fit=crop&w=900&q=85",
    is_vegetarian: true,
    is_available: true,
  },
  {
    id: 3,
    name: "Wild mushroom tagliatelle",
    category: "Mains",
    description: "Hand-cut pasta, forest mushrooms, parmesan, thyme",
    price: 480,
    image_url:
      "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=900&q=85",
    is_vegetarian: true,
    is_available: true,
  },
  {
    id: 4,
    name: "Seared salmon",
    category: "Mains",
    description: "Crispy potatoes, shaved fennel, lemon beurre blanc",
    price: 680,
    image_url:
      "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=900&q=85",
    is_vegetarian: false,
    is_available: false,
  },
  {
    id: 5,
    name: "Garden spritz",
    category: "Drinks",
    description: "Elderflower, cucumber, sparkling wine, fresh mint",
    price: 360,
    image_url:
      "https://images.unsplash.com/photo-1513558161293-c8328484edb2?auto=format&fit=crop&w=900&q=85",
    is_vegetarian: true,
    is_available: true,
  },
  {
    id: 6,
    name: "Blood orange fizz",
    category: "Drinks",
    description: "Blood orange, rosemary, soda, a little sunshine",
    price: 180,
    image_url:
      "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=900&q=85",
    is_vegetarian: true,
    is_available: true,
  },
  {
    id: 7,
    name: "Olive oil cake",
    category: "Desserts",
    description: "Macerated berries, vanilla cream, sea salt",
    price: 320,
    image_url:
      "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=85",
    is_vegetarian: true,
    is_available: true,
  },
  {
    id: 8,
    name: "Dark chocolate mousse",
    category: "Desserts",
    description: "70% chocolate, hazelnut praline, crème fraîche",
    price: 380,
    image_url:
      "https://images.unsplash.com/photo-1511911063855-2bf39afa5b2e?auto=format&fit=crop&w=900&q=85",
    is_vegetarian: true,
    is_available: true,
  },
];

export async function getMenu() {
  if (!supabaseClient) return { items: sampleMenu, source: "sample" };

  const { data, error } = await supabaseClient
    .from("menu_items")
    .select(
      "id, name, category_id, description, price, image_url, is_vegetarian, is_available, sort_order, category:menu_categories(name)",
    )
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;
  return {
    items: data.map((item) => ({
      ...item,
      category: item.category?.name ?? "Uncategorized",
      price: Number(item.price),
    })),
    source: "supabase",
  };
}

export async function getMenuCategories() {
  if (!supabaseClient) return defaultMenuCategories;

  const { data, error } = await supabaseClient
    .from("menu_categories")
    .select("name")
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return data.map((category) => category.name);
}

export async function getRestaurantSettings() {
  if (!supabaseClient) return defaultRestaurantSettings;

  const { data, error } = await supabaseClient
    .from("restaurant_settings")
    .select("restaurant_name, logo_url, whatsapp_number")
    .eq("id", 1)
    .maybeSingle();

  if (error) throw error;
  return {
    ...defaultRestaurantSettings,
    ...data,
    logo_url: data?.logo_url ?? "",
    whatsapp_number: data?.whatsapp_number ?? "",
  };
}
