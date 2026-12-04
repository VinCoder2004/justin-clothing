import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { supabase } from "./lib/supabase";
import { fetchProducts } from "./lib/shop";
import type { Product } from "./lib/shop";
import { Panels } from "./Checkout";

type Category = "Tops" | "Bottoms" | "Outerwear";

type IconName =
  | "arrow"
  | "bag"
  | "chevron"
  | "close"
  | "heart"
  | "menu"
  | "minus"
  | "plus"
  | "search"
  | "shirt"
  | "sparkle"
  | "truck"
  | "user";

const iconPaths: Record<IconName, ReactNode> = {
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  bag: (
    <>
      <path d="M5 8h14l-1 13H6L5 8Z" />
      <path d="M9 10V6a3 3 0 0 1 6 0v4" />
    </>
  ),
  chevron: <path d="m8 10 4 4 4-4" />,
  close: <path d="M5 5l14 14M19 5 5 19" />,
  heart: (
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8Z" />
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  minus: <path d="M5 12h14" />,
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 5 5" />
    </>
  ),
  shirt: (
    <>
      <path d="m8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4" />
      <path d="M8 3a4 4 0 0 0 8 0" />
    </>
  ),
  sparkle: <path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z" />,
  truck: (
    <>
      <path d="M3 6h11v11H3zM14 10h4l3 3v4h-7z" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="18" cy="18" r="2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
};

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconPaths[name]}
    </svg>
  );
}


const money = (value: number) => `₱${value.toLocaleString("en-PH")}`;

function Brand() {
  return (
    <a className="brand" href="#top" aria-label="Daily Moods home">
      <span className="brand-mark">
        <Icon name="shirt" size={23} />
      </span>
      <span className="brand-copy">
        <strong>
          daily moods<span>.</span>
        </strong>
        <small>CLOTHING</small>
      </span>
    </a>
  );
}

export default function App() {
  const [category, setCategory] = useState<"All" | Category>("All");
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({}); // keyed by size (variant) id
  const [panel, setPanel] = useState<"checkout" | "orders" | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [size, setSize] = useState<number | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const load = () => fetchProducts().then(setProducts).catch((e) => setToast(e.message));
    load();
    const ch = supabase.channel("shop").on("postgres_changes", { event: "*", schema: "public", table: "product_variants" }, load).on("postgres_changes", { event: "*", schema: "public", table: "products" }, load).subscribe();
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSignedIn(!!s));
    return () => { supabase.removeChannel(ch); sub.subscription.unsubscribe(); };
  }, []);
  useEffect(() => setSize(null), [quickView]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    document.body.style.overflow = cartOpen || quickView || menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [cartOpen, quickView, menuOpen]);

  const visibleProducts = useMemo(
    () =>
      products.filter(
        (product) =>
          (category === "All" || product.category === category) &&
          (!query || product.name.toLowerCase().includes(query.toLowerCase())),
      ),
    [products, category, query],
  );

  const lookup = new Map(products.flatMap((p) => p.variants.map((v) => [v.id, { product: p, variant: v }] as const)));
  const cartItems = Object.entries(cart)
    .map(([id, quantity]) => ({ ...lookup.get(Number(id))!, quantity }))
    .filter((item) => item.product);
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const addToCart = (product: Product, variantId: number) => {
    const v = product.variants.find((x) => x.id === variantId)!;
    setCart((c) => ({ ...c, [variantId]: Math.min(v.stock, (c[variantId] || 0) + 1) }));
    setToast(`${product.name} (${v.size}) added to your bag`);
  };

  const updateQuantity = (id: number, change: number) => {
    setCart((c) => {
      const next = Math.min(lookup.get(id)?.variant.stock ?? 0, (c[id] || 0) + change);
      const u = { ...c };
      if (next <= 0) delete u[id];
      else u[id] = next;
      return u;
    });
  };

  const chooseCategory = (next: "All" | Category) => {
    setCategory(next);
    document.querySelector("#shop")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div id="top">
      <div className="announcement">
        <p>
          <Icon name="truck" size={16} /> Free nationwide shipping on orders over ₱2,500
        </p>
        <button onClick={() => setToast("Welcome to Daily Moods! Enjoy your visit.")}>
          Need help?
        </button>
      </div>

      <header className="site-header">
        <button className="mobile-icon" onClick={() => setMenuOpen(true)} aria-label="Open menu">
          <Icon name="menu" />
        </button>
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#new">New in</a>
          <a href="#shop">
            Shop <Icon name="chevron" size={15} />
          </a>
          <a href="#collections">Collections</a>
          <a href="#story">Our story</a>
        </nav>
        <div className="header-actions">
          <button onClick={() => setSearchOpen(!searchOpen)} aria-label="Search">
            <Icon name="search" />
          </button>
          <button
            className="desktop-action"
            aria-label="Account"
            onClick={() => setPanel("orders")}
          >
            <Icon name="user" />
          </button>
          <button
            className="bag-button"
            onClick={() => setCartOpen(true)}
            aria-label={`Shopping bag with ${cartCount} items`}
          >
            <Icon name="bag" />
            {cartCount > 0 && <span>{cartCount}</span>}
          </button>
        </div>
        {searchOpen && (
          <div className="search-panel">
            <Icon name="search" size={19} />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the collection..."
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  setSearchOpen(false);
                  document.querySelector("#shop")?.scrollIntoView({ behavior: "smooth" });
                }
              }}
            />
            <button onClick={() => setSearchOpen(false)} aria-label="Close search">
              <Icon name="close" size={18} />
            </button>
          </div>
        )}
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">
              <i /> THE EVERYDAY COLLECTION
            </span>
            <h1>
              Made for
              <br />
              every <em>mood.</em>
            </h1>
            <p>
              Thoughtfully made essentials for slow mornings, busy days, and everything in between.
            </p>
            <div className="hero-actions">
              <a className="button primary" href="#shop">
                Shop the collection <Icon name="arrow" size={18} />
              </a>
              <button className="text-button" onClick={() => chooseCategory("All")}>
                Explore essentials
              </button>
            </div>
            <div className="hero-proof">
              <div className="avatar-stack">
                <span>SR</span>
                <span>MT</span>
                <span>AL</span>
              </div>
              <p>
                <strong>4.9 out of 5</strong>
                <br />
                Loved by 2,000+ everyday people
              </p>
            </div>
          </div>
          <div className="hero-image-wrap">
            <img
              src="/images/clothing-editorial.png"
              alt="Warm neutral everyday clothing collection"
            />
            <div className="hero-note">
              <span>
                <Icon name="sparkle" size={17} />
              </span>
              <p>
                <strong>Natural comfort</strong>Soft fabrics, relaxed fits
              </p>
            </div>
            <span className="image-caption">01 / WARM NEUTRALS</span>
          </div>
        </section>

        <section className="value-strip" aria-label="Store benefits">
          <div>
            <strong>Made to live in</strong>
            <span>Comfort-first fits, always</span>
          </div>
          <div>
            <strong>Mindfully chosen</strong>
            <span>Better fabrics, less waste</span>
          </div>
          <div>
            <strong>Easy exchanges</strong>
            <span>30 days to change your mind</span>
          </div>
        </section>

        <section className="category-section" id="collections">
          <div className="section-heading">
            <div>
              <span className="eyebrow">FIND YOUR FIT</span>
              <h2>Shop by category</h2>
            </div>
            <p>
              Everyday pieces that move with you,
              <br />
              wherever the day takes you.
            </p>
          </div>
          <div className="category-grid">
            <button className="category-card category-tops" onClick={() => chooseCategory("Tops")}>
              <span>01</span>
              <div>
                <p>Easy staples</p>
                <h3>Tops</h3>
                <i>
                  <Icon name="arrow" />
                </i>
              </div>
            </button>
            <button
              className="category-card category-bottoms"
              onClick={() => chooseCategory("Bottoms")}
            >
              <span>02</span>
              <div>
                <p>Built for every day</p>
                <h3>Bottoms</h3>
                <i>
                  <Icon name="arrow" />
                </i>
              </div>
            </button>
            <button
              className="category-card category-outerwear"
              onClick={() => chooseCategory("Outerwear")}
            >
              <span>03</span>
              <div>
                <p>Layers to love</p>
                <h3>Outerwear</h3>
                <i>
                  <Icon name="arrow" />
                </i>
              </div>
            </button>
          </div>
        </section>

        <section className="products-section" id="shop">
          <div className="products-heading" id="new">
            <div>
              <span className="eyebrow">FRESHLY PICKED</span>
              <h2>New & noteworthy</h2>
            </div>
            <div className="category-tabs" role="tablist" aria-label="Product categories">
              {(["All", "Tops", "Bottoms", "Outerwear"] as const).map((item) => (
                <button
                  className={category === item ? "active" : ""}
                  key={item}
                  onClick={() => setCategory(item)}
                  role="tab"
                  aria-selected={category === item}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div className="product-grid">
            {visibleProducts.map((product) => (
              <article className="product-card" key={product.id}>
                <div className="product-image">
                  <img src={product.image} alt={product.name} />
                  {product.tag && <span className="product-tag">{product.tag}</span>}
                  <button
                    className={`favorite ${favorites.includes(product.id) ? "selected" : ""}`}
                    onClick={() =>
                      setFavorites((current) =>
                        current.includes(product.id)
                          ? current.filter((id) => id !== product.id)
                          : [...current, product.id],
                      )
                    }
                    aria-label={`Favorite ${product.name}`}
                  >
                    <Icon name="heart" size={18} />
                  </button>
                  <button className="quick-add" onClick={() => setQuickView(product)}>
                    Add to bag <Icon name="plus" size={17} />
                  </button>
                  <button
                    className="image-click"
                    onClick={() => setQuickView(product)}
                    aria-label={`View ${product.name}`}
                  />
                </div>
                <button className="product-info" onClick={() => setQuickView(product)}>
                  <div>
                    <p>
                      {product.category} · {product.color}
                    </p>
                    <h3>{product.name}</h3>
                  </div>
                  <p className="price">
                    {money(product.price)}{" "}
                    {product.oldPrice && <del>{money(product.oldPrice)}</del>}
                  </p>
                </button>
              </article>
            ))}
          </div>
          {visibleProducts.length === 0 && (
            <div className="empty-results">
              <Icon name="search" size={28} />
              <h3>No pieces found</h3>
              <p>Try a different search or browse all of our essentials.</p>
              <button
                className="button primary"
                onClick={() => {
                  setQuery("");
                  setCategory("All");
                }}
              >
                View all products
              </button>
            </div>
          )}
        </section>

        <section className="story-section" id="story">
          <div className="story-card">
            <span className="eyebrow light">OUR POINT OF VIEW</span>
            <h2>
              Less deciding.
              <br />
              <em>More living.</em>
            </h2>
            <p>
              We make the reliable pieces you reach for without thinking — uncomplicated,
              considered, and always comfortable.
            </p>
            <a href="#shop">
              Discover our philosophy <Icon name="arrow" size={17} />
            </a>
          </div>
          <div className="story-quote">
            <span>“</span>
            <blockquote>Clothes should feel like you — only more comfortable.</blockquote>
            <p>THE DAILY MOODS PROMISE</p>
          </div>
        </section>

        <section className="newsletter">
          <div>
            <span className="eyebrow">A LITTLE SOMETHING</span>
            <h2>Get 10% off your first order.</h2>
            <p>Plus new drops, style notes, and the occasional good mood.</p>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setToast("You're on the list — welcome!");
              (event.currentTarget.elements.namedItem("email") as HTMLInputElement).value = "";
            }}
          >
            <input
              name="email"
              type="email"
              placeholder="Your email address"
              aria-label="Email address"
              required
            />
            <button type="submit" aria-label="Join newsletter">
              <Icon name="arrow" />
            </button>
          </form>
        </section>
      </main>

      <footer>
        <div className="footer-main">
          <div className="footer-brand">
            <Brand />
            <p>
              Everyday essentials.
              <br />
              Effortless style. Every mood.
            </p>
          </div>
          <div>
            <strong>Shop</strong>
            <a href="#new">New arrivals</a>
            <a href="#shop">All clothing</a>
            <button onClick={() => chooseCategory("Tops")}>Tops</button>
            <button onClick={() => chooseCategory("Bottoms")}>Bottoms</button>
          </div>
          <div>
            <strong>About</strong>
            <a href="#story">Our story</a>
            <a href="#story">Materials</a>
            <a href="#story">Journal</a>
            <a href="#story">Careers</a>
          </div>
          <div>
            <strong>Help</strong>
            <button onClick={() => setToast("Our help center is coming soon.")}>Contact us</button>
            <button onClick={() => setToast("Shipping takes 2–5 business days.")}>Shipping</button>
            <button onClick={() => setToast("Returns are accepted within 30 days.")}>
              Returns
            </button>
            <button onClick={() => setToast("Your size guide is coming soon.")}>Size guide</button>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Daily Moods & Bites Company</span>
          <div>
            <a href="#top">Privacy</a>
            <a href="#top">Terms</a>
            <a href="#top">Instagram</a>
          </div>
        </div>
      </footer>

      {menuOpen && (
        <div className="mobile-menu-layer">
          <button className="overlay" onClick={() => setMenuOpen(false)} aria-label="Close menu" />
          <aside className="mobile-menu">
            <div>
              <Brand />
              <button onClick={() => setMenuOpen(false)}>
                <Icon name="close" />
              </button>
            </div>
            <nav>
              <a href="#new" onClick={() => setMenuOpen(false)}>
                New in <span>01</span>
              </a>
              <a href="#shop" onClick={() => setMenuOpen(false)}>
                Shop all <span>02</span>
              </a>
              <a href="#collections" onClick={() => setMenuOpen(false)}>
                Collections <span>03</span>
              </a>
              <a href="#story" onClick={() => setMenuOpen(false)}>
                Our story <span>04</span>
              </a>
            </nav>
            <p>Every day. Your style.</p>
          </aside>
        </div>
      )}

      {cartOpen && (
        <div className="drawer-layer">
          <button className="overlay" onClick={() => setCartOpen(false)} aria-label="Close cart" />
          <aside className="cart-drawer" aria-label="Shopping bag">
            <div className="drawer-header">
              <div>
                <span className="eyebrow">YOUR SELECTION</span>
                <h2>
                  Shopping bag <small>{cartCount}</small>
                </h2>
              </div>
              <button onClick={() => setCartOpen(false)} aria-label="Close cart">
                <Icon name="close" />
              </button>
            </div>
            <div className="cart-body">
              {cartItems.length === 0 ? (
                <div className="empty-cart">
                  <span>
                    <Icon name="bag" size={28} />
                  </span>
                  <h3>Your bag is feeling light</h3>
                  <p>Fill it with pieces made for every mood.</p>
                  <button className="button primary" onClick={() => setCartOpen(false)}>
                    Start shopping
                  </button>
                </div>
              ) : (
                cartItems.map(({ product, variant, quantity }) => (
                  <div className="cart-item" key={variant.id}>
                    <img src={product.image} alt={product.name} />
                    <div>
                      <p>{product.category}</p>
                      <h3>{product.name}</h3>
                      <span>{product.color} · {variant.size}</span>
                      <div className="quantity">
                        <button onClick={() => updateQuantity(variant.id, -1)}>
                          <Icon name="minus" size={14} />
                        </button>
                        <strong>{quantity}</strong>
                        <button onClick={() => updateQuantity(variant.id, 1)}>
                          <Icon name="plus" size={14} />
                        </button>
                      </div>
                    </div>
                    <strong>{money(product.price * quantity)}</strong>
                  </div>
                ))
              )}
            </div>
            {cartItems.length > 0 && (
              <div className="cart-footer">
                <div>
                  <span>Subtotal</span>
                  <strong>{money(subtotal)}</strong>
                </div>
                <p>Shipping calculated at checkout</p>
                <button
                  className="button primary"
                  onClick={() => { setCartOpen(false); setPanel("checkout"); }}
                >
                  Checkout <Icon name="arrow" size={18} />
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {quickView && (
        <div className="modal-layer">
          <button
            className="overlay"
            onClick={() => setQuickView(null)}
            aria-label="Close product"
          />
          <div className="quick-view" role="dialog" aria-modal="true" aria-label={quickView.name}>
            <button
              className="modal-close"
              onClick={() => setQuickView(null)}
              aria-label="Close product"
            >
              <Icon name="close" />
            </button>
            <img src={quickView.image} alt={quickView.name} />
            <div className="quick-copy">
              <span className="eyebrow">
                {quickView.category} · {quickView.color}
              </span>
              <h2>{quickView.name}</h2>
              <strong className="quick-price">{money(quickView.price)}</strong>
              <p>{quickView.description}</p>
              <label>Choose your size</label>
              <div className="sizes">
                {quickView.variants.map((v) => (
                  <button key={v.id} disabled={v.stock === 0} className={size === v.id ? "active" : ""} onClick={() => setSize(v.id)}>{v.size}</button>
                ))}
              </div>
              {size && (lookup.get(size)?.variant.stock ?? 0) <= 5 && <small className="low">Only {lookup.get(size)!.variant.stock} left</small>}
              <button
                className="button primary full"
                disabled={!size} onClick={() => { addToCart(quickView, size!); setQuickView(null); setCartOpen(true); }}
              >
                Add to bag <Icon name="bag" size={18} />
              </button>
              <small>
                <Icon name="truck" size={16} /> Free shipping over ₱2,500 · Easy 30-day exchanges
              </small>
            </div>
          </div>
        </div>
      )}

      {panel && (
        <Panels mode={panel} signedIn={signedIn} onClose={() => setPanel(null)} onPlaced={() => setCart({})} notify={setToast}
          lines={cartItems.map((i) => ({ variantId: i.variant.id, quantity: i.quantity, name: i.product.name, size: i.variant.size, price: i.product.price }))} />
      )}

      {toast && (
        <div className="toast" role="status">
          <span>
            <Icon name="sparkle" size={15} />
          </span>
          {toast}
        </div>
      )}
    </div>
  );
}
