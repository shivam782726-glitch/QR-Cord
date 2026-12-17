import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ChevronDown,
  Check,
  CircleHelp,
  Leaf,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import {
  defaultMenuCategories,
  defaultRestaurantSettings,
  getMenu,
  getMenuCategories,
  getRestaurantSettings,
} from "./menu.js";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const cartStorageKey = "juniper-stone-cart";
const fallbackWhatsAppNumber = import.meta.env.VITE_WHATSAPP_NUMBER?.trim() ?? "";

function readSavedCart() {
  try {
    const savedCart = JSON.parse(localStorage.getItem(cartStorageKey) ?? "[]");
    if (!Array.isArray(savedCart)) return [];

    return savedCart.filter(
      (item) =>
        item &&
        (typeof item.id === "string" || typeof item.id === "number") &&
        typeof item.name === "string" &&
        Number.isFinite(Number(item.price)) &&
        Number.isInteger(item.quantity) &&
        item.quantity > 0,
    ).map((item) => ({
      ...item,
      price: Number(item.price),
      note: typeof item.note === "string" ? item.note : "",
    }));
  } catch {
    return [];
  }
}

function getTableNumber() {
  const value = new URLSearchParams(window.location.search).get("table");
  return value && /^[a-zA-Z0-9-]{1,12}$/.test(value) ? value : null;
}

function DietaryMark({ vegetarian }) {
  return (
    <span
      className={`dietary-mark ${vegetarian ? "dietary-mark--veg" : "dietary-mark--nonveg"}`}
      title={vegetarian ? "Vegetarian" : "Non-vegetarian"}
      aria-label={vegetarian ? "Vegetarian" : "Non-vegetarian"}
    >
      <span />
    </span>
  );
}

function QuantityControl({
  quantity,
  onDecrease,
  onIncrease,
  label,
  disableIncrease = false,
}) {
  return (
    <div className="quantity-control" aria-label={`${label} quantity`}>
      <button onClick={onDecrease} aria-label={`Remove one ${label}`}>
        <Minus size={14} />
      </button>
      <span aria-live="polite">{quantity}</span>
      <button
        onClick={onIncrease}
        aria-label={`Add one ${label}`}
        disabled={disableIncrease}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}

function MenuItem({ item, quantity, onAdd, onDecrease, onIncrease }) {
  return (
    <article className={`menu-card ${item.is_available ? "" : "is-sold-out"}`}>
      <div className="menu-card__image-wrap">
        <img
          className="menu-card__image"
          src={item.image_url}
          alt={item.name}
          loading="lazy"
        />
        <span className="menu-card__category">{item.category}</span>
        {!item.is_available && (
          <span className="menu-card__sold-out">Sold out</span>
        )}
      </div>
      <div className="menu-card__body">
        <div className="menu-card__heading">
          <div className="menu-card__title-group">
            <DietaryMark vegetarian={item.is_vegetarian} />
            <h3>{item.name}</h3>
          </div>
          <span className="menu-card__price">{money.format(item.price)}</span>
        </div>
        <p>{item.description}</p>
        <div className="menu-card__actions">
          {quantity === 0 ? (
            <button
              className="add-button"
              onClick={onAdd}
              disabled={!item.is_available}
            >
              <Plus size={14} /> Add
            </button>
          ) : (
            <QuantityControl
              quantity={quantity}
              onDecrease={onDecrease}
              onIncrease={onIncrease}
              label={item.name}
              disableIncrease={!item.is_available}
            />
          )}
        </div>
      </div>
    </article>
  );
}

function RestaurantBrand({ settings, className = "" }) {
  return (
    <a className={`brand ${className}`} href="/" aria-label={`${settings.restaurant_name} home`}>
      {settings.logo_url ? (
        <img className="brand__logo" src={settings.logo_url} alt="" />
      ) : (
        <span className="brand__mark"><span /><span /><span /></span>
      )}
      <span className="brand__name">{settings.restaurant_name}</span>
    </a>
  );
}

function App() {
  const [menu, setMenu] = useState([]);
  const [menuCategories, setMenuCategories] = useState(defaultMenuCategories);
  const [restaurantSettings, setRestaurantSettings] = useState(defaultRestaurantSettings);
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [vegetarianOnly, setVegetarianOnly] = useState(false);
  const [tableNumber] = useState(getTableNumber);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [usingSample, setUsingSample] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [cart, setCart] = useState(readSavedCart);
  const [cartStorageError, setCartStorageError] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [orderSent, setOrderSent] = useState(false);
  const [whatsAppOrderUrl, setWhatsAppOrderUrl] = useState("");

  useEffect(() => {
    let active = true;
    const refreshMenu = async (initialLoad = false) => {
      try {
        const [{ items, source }, nextCategories, nextSettings] = await Promise.all([
          getMenu(),
          getMenuCategories(),
          getRestaurantSettings(),
        ]);
        if (!active) return;
        setMenu(items);
        setMenuCategories(nextCategories);
        setRestaurantSettings(nextSettings);
        setUsingSample(source === "sample");
        setError("");
      } catch (refreshError) {
        if (!active) return;
        if (initialLoad) {
          setError("We couldn't load the menu. Please try again in a moment.");
        } else {
          console.error("Could not refresh the restaurant menu.", refreshError);
        }
      } finally {
        if (active && initialLoad) setLoading(false);
      }
    };

    refreshMenu(true);
    const refreshInterval = window.setInterval(() => refreshMenu(), 15000);

    return () => {
      active = false;
      window.clearInterval(refreshInterval);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(cartStorageKey, JSON.stringify(cart));
      setCartStorageError(false);
    } catch {
      setCartStorageError(true);
    }
  }, [cart]);

  const cartItemCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartTotal = cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0,
  );
  const restaurantWhatsAppNumber =
    restaurantSettings.whatsapp_number?.trim() || fallbackWhatsAppNumber;
  const isWhatsAppNumberValid = /^\d{8,15}$/.test(restaurantWhatsAppNumber);

  function addToCart(item) {
    setOrderSent(false);
    setCart((current) => {
      const existing = current.find((cartItem) => cartItem.id === item.id);
      if (existing) {
        return current.map((cartItem) =>
          cartItem.id === item.id
            ? { ...cartItem, quantity: cartItem.quantity + 1 }
            : cartItem,
        );
      }

      return [
        ...current,
        { ...item, price: Number(item.price), quantity: 1, note: "" },
      ];
    });
  }

  function changeItemQuantity(id, amount) {
    setCart((current) => {
      const item = current.find((cartItem) => cartItem.id === id);
      if (!item) return current;
      return item.quantity + amount <= 0
        ? current.filter((cartItem) => cartItem.id !== id)
        : current.map((cartItem) =>
            cartItem.id === id
              ? { ...cartItem, quantity: cartItem.quantity + amount }
              : cartItem,
          );
    });
  }

  function updateItemNote(id, note) {
    setCart((current) =>
      current.map((item) => (item.id === id ? { ...item, note } : item)),
    );
  }

  function placeOrder() {
    if (!cart.length || !tableNumber || !isWhatsAppNumberValid) return;

    const orderLines = cart.map((item) => {
      const line = `${item.quantity} x ${item.name} - ${money.format(item.price * item.quantity)}`;
      const note = item.note.trim();
      return note ? `${line}\n   Note: ${note}` : line;
    });
    const nameLine = customerName.trim() ? `Name: ${customerName.trim()}\n` : "";
    const message = [
      `🧾 New Order - Table ${tableNumber}`,
      `${nameLine}------------------`,
      ...orderLines,
      "------------------",
      `Total: ${money.format(cartTotal)}`,
      `Time: ${new Date().toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      })}`,
    ].join("\n");
    const whatsappUrl = `https://wa.me/${restaurantWhatsAppNumber}?text=${encodeURIComponent(message)}`;

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    setWhatsAppOrderUrl(whatsappUrl);
    setCart([]);
    setCustomerName("");
    setOrderSent(true);
    setIsCartOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const visibleItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return menu.filter((item) => {
      const matchesCategory =
        activeCategory === "All" || item.category === activeCategory;
      const matchesSearch =
        !query ||
        `${item.name} ${item.description} ${item.category}`
          .toLowerCase()
          .includes(query);
      return (
        matchesCategory &&
        matchesSearch &&
        (!vegetarianOnly || item.is_vegetarian)
      );
    });
  }, [menu, activeCategory, search, vegetarianOnly]);

  const groupedItems = useMemo(() => {
    if (activeCategory !== "All") return [[activeCategory, visibleItems]];
    return menuCategories
      .map((category) => [
        category,
        visibleItems.filter((item) => item.category === category),
      ])
      .filter(([, items]) => items.length > 0);
  }, [activeCategory, menuCategories, visibleItems]);

  useEffect(() => {
    if (activeCategory !== "All" && !menuCategories.includes(activeCategory)) {
      setActiveCategory("All");
    }
  }, [activeCategory, menuCategories]);

  if (orderSent) {
    return (
      <div className="app-shell">
        <header className="topbar">
          <RestaurantBrand settings={restaurantSettings} />
          {tableNumber && <span className="table-pill">Table {tableNumber}</span>}
        </header>
        <main className="order-confirmation">
          <span className="order-confirmation__icon"><Check size={28} /></span>
          <span className="section-kicker">THANK YOU</span>
          <h1>Order sent!</h1>
          <p>Your order message is ready in WhatsApp. We can't wait to make it for you.</p>
          {tableNumber && <span className="table-pill">Table {tableNumber}</span>}
          <a
            className="open-whatsapp-button"
            href={whatsAppOrderUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={16} /> Open WhatsApp
          </a>
          <button className="back-to-menu" onClick={() => setOrderSent(false)}>
            <ArrowLeft size={15} /> Back to the menu
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <RestaurantBrand settings={restaurantSettings} />
        <div className="topbar__right">
          <span className="open-status"><span /> Open today</span>
          {tableNumber && (
            <span className="table-pill">Table {tableNumber}</span>
          )}
        </div>
      </header>

      <main>
        {isCartOpen ? (
          <section className="cart-page" aria-labelledby="cart-title">
            <button
              className="back-to-menu cart-page__back"
              onClick={() => setIsCartOpen(false)}
            >
              <ArrowLeft size={15} /> Back to menu
            </button>
            <div className="cart-page__heading">
              <div>
                <span className="section-kicker">YOUR SELECTION</span>
                <h1 id="cart-title">Your order</h1>
              </div>
              {tableNumber && (
                <div className="cart-table">
                  <span>ORDER FOR</span>
                  <strong>Table {tableNumber}</strong>
                </div>
              )}
            </div>

            {!tableNumber && (
              <div className="cart-alert" role="status">
                Please scan the QR code on your table again to place your order.
              </div>
            )}
            {cartStorageError && (
              <div className="cart-alert" role="status">
                Your browser couldn't save this cart. Keep this page open until you order.
              </div>
            )}

            {cart.length === 0 ? (
              <>
                <div className="cart-empty">
                  <span className="empty-state__icon"><ShoppingBag size={20} /></span>
                  <strong>Your cart is waiting for something good.</strong>
                  <span>Add a dish from the menu to get started.</span>
                </div>
                <button className="place-order-button" disabled>
                  <span>Place Order</span>
                  <span>{money.format(0)}</span>
                </button>
              </>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map((item) => (
                    <article className="cart-item" key={item.id}>
                      <img src={item.image_url} alt="" />
                      <div className="cart-item__details">
                        <div className="cart-item__top">
                          <div>
                            <h2>{item.name}</h2>
                            <span>{money.format(item.price)} each</span>
                          </div>
                          <strong>{money.format(item.price * item.quantity)}</strong>
                        </div>
                        <div className="cart-item__bottom">
                          <QuantityControl
                            quantity={item.quantity}
                            onDecrease={() => changeItemQuantity(item.id, -1)}
                            onIncrease={() => changeItemQuantity(item.id, 1)}
                            label={item.name}
                          />
                          <label className="special-instructions">
                            <span>Special instructions <i>(optional)</i></span>
                            <input
                              type="text"
                              maxLength={160}
                              placeholder="e.g. less spicy"
                              value={item.note}
                              onChange={(event) => updateItemNote(item.id, event.target.value)}
                            />
                          </label>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                <label className="customer-name">
                  <span>Customer name <i>(optional)</i></span>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="What should we call you?"
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                  />
                </label>

                <div className="cart-total">
                  <span>Total <small>{cartItemCount} {cartItemCount === 1 ? "item" : "items"}</small></span>
                  <strong>{money.format(cartTotal)}</strong>
                </div>
                {!isWhatsAppNumberValid && (
                  <p className="cart-setup-note">
                    Add a valid VITE_WHATSAPP_NUMBER in your environment to enable ordering.
                  </p>
                )}
                <button
                  className="place-order-button"
                  disabled={!cart.length || !tableNumber || !isWhatsAppNumberValid}
                  onClick={placeOrder}
                >
                  <span>Place Order</span>
                  <span>{money.format(cartTotal)}</span>
                </button>
              </>
            )}
          </section>
        ) : (
          <>
        <section className="hero">
          <div className="hero__copy">
            <div className="eyebrow"><Sparkles size={13} /> SEASONAL, LOCAL, ALWAYS GOOD</div>
            <h1>A little something<br /><em>for every appetite.</em></h1>
            <p>Thoughtful plates, good company, and ingredients that have a story to tell.</p>
            <a className="explore-link" href="#menu">
              Explore the menu <ArrowDown size={15} />
            </a>
          </div>
          <div className="hero__image" role="img" aria-label="A table set for a meal">
            <div className="hero__image-note">
              <span>Made with care</span>
              <span>Served with joy.</span>
            </div>
          </div>
          <div className="hero__side-note">GOOD FOOD, GOOD COMPANY · EST. 2018</div>
        </section>

        <section className="menu-section" id="menu">
          <div className="menu-intro">
            <div>
              <span className="section-kicker">THE GOOD STUFF</span>
              <h2>Our menu</h2>
            </div>
            <div className="menu-intro__note">
              <span className="mini-leaf"><Leaf size={14} /></span>
              <span>Seasonal ingredients.<br />Made fresh, every day.</span>
            </div>
          </div>

          <div className="menu-controls">
            <div className="category-list" role="tablist" aria-label="Menu categories">
              {["All", ...menuCategories].map((category) => (
                <button
                  className={`category-button ${activeCategory === category ? "is-active" : ""}`}
                  key={category}
                  onClick={() => setActiveCategory(category)}
                  role="tab"
                  aria-selected={activeCategory === category}
                >
                  {category}
                </button>
              ))}
            </div>
            <div className="menu-tools">
              <label className="search-field">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Find a dish..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search menu"
                />
                {search && (
                  <button
                    className="clear-search"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </label>
              <button
                className={`filter-button ${vegetarianOnly ? "is-active" : ""}`}
                onClick={() => setVegetarianOnly((current) => !current)}
                aria-pressed={vegetarianOnly}
              >
                <SlidersHorizontal size={15} />
                <span>Veg only</span>
                <span className="filter-switch"><span /></span>
              </button>
            </div>
          </div>

          {usingSample && (
            <div className="sample-notice">
              <CircleHelp size={15} />
              <span>Showing a sample menu. Connect Supabase to publish yours.</span>
              <ChevronDown size={14} />
            </div>
          )}

          {loading ? (
            <div className="loading-state" aria-live="polite">
              <span className="loading-state__icon"><Utensils size={18} /></span>
              <span>Setting the table...</span>
            </div>
          ) : error ? (
            <div className="empty-state" role="alert">{error}</div>
          ) : groupedItems.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon"><Search size={19} /></span>
              <strong>Nothing on the menu just yet.</strong>
              <span>Try another search or category.</span>
            </div>
          ) : (
            <div className="menu-groups">
              {groupedItems.map(([category, items]) => (
                <section className="menu-group" key={category}>
                  {activeCategory === "All" && (
                    <div className="menu-group__header">
                      <h3>{category}</h3>
                      <span>{String(items.length).padStart(2, "0")} PLATES</span>
                    </div>
                  )}
                  <div className="menu-grid">
                    {items.map((item) => {
                      const quantity =
                        cart.find((cartItem) => cartItem.id === item.id)?.quantity ?? 0;
                      return (
                        <MenuItem
                          key={item.id}
                          item={item}
                          quantity={quantity}
                          onAdd={() => addToCart(item)}
                          onDecrease={() => changeItemQuantity(item.id, -1)}
                          onIncrease={() => changeItemQuantity(item.id, 1)}
                        />
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          {!loading && !error && (
            <div className="dietary-legend">
              <DietaryMark vegetarian />
              <span>Vegetarian</span>
              <DietaryMark vegetarian={false} />
              <span>Non-vegetarian</span>
            </div>
          )}
        </section>

        <section className="visit-card">
          <div className="visit-card__icon"><Utensils size={17} /></div>
          <div>
            <span className="section-kicker">STAY A LITTLE LONGER</span>
            <h2>There's always room<br />for one more.</h2>
          </div>
          <p>Good food tastes even better when shared. Let us know if you need anything.</p>
          {tableNumber && <span className="visit-card__table">You're at table {tableNumber}</span>}
        </section>
          </>
        )}
      </main>

      {!isCartOpen && (
      <footer className="footer">
        <RestaurantBrand settings={restaurantSettings} className="brand--footer" />
        <span>GOOD THINGS GROW HERE · MADE WITH LOVE</span>
        <span>© 2025 {restaurantSettings.restaurant_name}</span>
      </footer>
      )}

      {!isCartOpen && (
        <>
          <button
            className={`mobile-filter-toggle ${showFilters ? "is-open" : ""}`}
            onClick={() => setShowFilters((current) => !current)}
            aria-expanded={showFilters}
            aria-label={showFilters ? "Close menu filters" : "Open menu filters"}
          >
            {showFilters ? <X size={17} /> : <SlidersHorizontal size={17} />}
          </button>
          {showFilters && (
            <div className="mobile-filter-panel">
              <strong>Explore the menu</strong>
              <div className="mobile-filter-panel__categories">
                {["All", ...menuCategories].map((category) => (
                  <button
                    className={activeCategory === category ? "is-active" : ""}
                    key={category}
                    onClick={() => {
                      setActiveCategory(category);
                      setShowFilters(false);
                    }}
                  >
                    {category}
                  </button>
                ))}
              </div>
              <button
                className={`mobile-filter-panel__veg ${vegetarianOnly ? "is-active" : ""}`}
                onClick={() => setVegetarianOnly((current) => !current)}
              >
                <Leaf size={16} /> Show vegetarian dishes only
                <span className="filter-switch"><span /></span>
              </button>
            </div>
          )}
        </>
      )}

      {cartItemCount > 0 && !isCartOpen && (
        <button className="cart-sticky-bar" onClick={() => setIsCartOpen(true)}>
          <span className="cart-sticky-bar__count">
            <ShoppingBag size={17} />
            {cartItemCount} {cartItemCount === 1 ? "item" : "items"}
          </span>
          <span className="cart-sticky-bar__action">
            View cart <strong>{money.format(cartTotal)}</strong>
          </span>
        </button>
      )}
    </div>
  );
}

export default App;
