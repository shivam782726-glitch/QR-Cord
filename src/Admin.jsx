import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ImagePlus,
  Leaf,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import AdminQr from "./AdminQr.jsx";
import {
  defaultRestaurantSettings,
  supabaseClient,
} from "./menu.js";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function getAdminData() {
  if (!supabaseClient) return Promise.reject(new Error("Supabase is not configured."));

  return Promise.all([
    supabaseClient
      .from("menu_categories")
      .select("id, name, sort_order")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabaseClient
      .from("menu_items")
      .select(
        "id, name, category_id, description, price, image_url, is_vegetarian, is_available, sort_order, category:menu_categories(name)",
      )
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabaseClient
      .from("restaurant_settings")
      .select("restaurant_name, logo_url, whatsapp_number")
      .eq("id", 1)
      .maybeSingle(),
  ]).then(([categoryResult, itemResult, settingsResult]) => {
    if (categoryResult.error) throw categoryResult.error;
    if (itemResult.error) throw itemResult.error;
    if (settingsResult.error) throw settingsResult.error;

    return {
      categories: categoryResult.data,
      items: itemResult.data.map((item) => ({
        ...item,
        category_name: item.category?.name ?? "Uncategorized",
        price: Number(item.price),
      })),
      settings: {
        ...defaultRestaurantSettings,
        ...settingsResult.data,
        logo_url: settingsResult.data?.logo_url ?? "",
        whatsapp_number: settingsResult.data?.whatsapp_number ?? "",
      },
    };
  });
}

function emptyDraft(categoryId = "") {
  return {
    name: "",
    price: "",
    description: "",
    category_id: categoryId ? String(categoryId) : "",
    is_vegetarian: true,
    is_available: true,
    image_url: "",
  };
}

async function compressPhoto(file) {
  const image = await createImageBitmap(file);
  const maxDimension = 1440;
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare this image for upload.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not compress this image."));
      },
      "image/jpeg",
      0.82,
    );
  });
}

function Admin() {
  const demoMode = !supabaseClient;
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(demoMode);
  const [adminState, setAdminState] = useState("signed-out");
  const [authError, setAuthError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [restaurantSettings, setRestaurantSettings] = useState(defaultRestaurantSettings);
  const [settingsDraft, setSettingsDraft] = useState(defaultRestaurantSettings);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState(null);
  const [draft, setDraft] = useState(emptyDraft());
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyItemId, setBusyItemId] = useState(null);
  const [busyCategoryId, setBusyCategoryId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!supabaseClient) return undefined;
    let active = true;

    supabaseClient.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setAuthError(sessionError.message);
      setSession(data.session);
      setAuthReady(true);
    }).catch((sessionError) => {
      if (!active) return;
      setAuthError(sessionError.message);
      setAuthReady(true);
    });

    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return;
        setSession(nextSession);
        setAdminState(nextSession ? "checking" : "signed-out");
        setAuthError("");
      },
    );

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !supabaseClient) {
      setAdminState("signed-out");
      return undefined;
    }

    let active = true;
    setAdminState("checking");
    setError("");

    async function verifyAdmin() {
      const { data: isAdmin, error: accessError } =
        await supabaseClient.rpc("is_menu_admin");
      if (accessError) throw accessError;
      if (!isAdmin) {
        if (active) setAdminState("denied");
        return;
      }

      const adminData = await getAdminData();
      if (!active) return;
      setCategories(adminData.categories);
      setItems(adminData.items);
      setRestaurantSettings(adminData.settings);
      setSettingsDraft(adminData.settings);
      setLogoPreview(adminData.settings.logo_url);
      setAdminState("ready");
    }

    verifyAdmin().catch((loadError) => {
      if (!active) return;
      setError(loadError.message || "Could not load the menu admin.");
      setAdminState("error");
    });

    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    if (!photoPreview.startsWith("blob:")) return undefined;
    return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  useEffect(() => {
    if (!logoPreview.startsWith("blob:")) return undefined;
    return () => URL.revokeObjectURL(logoPreview);
  }, [logoPreview]);

  async function handleLogin(event) {
    event.preventDefault();
    if (!supabaseClient) return;
    setBusy(true);
    setAuthError("");
    try {
      const { data, error: loginError } =
        await supabaseClient.auth.signInWithPassword({ email, password });
      if (loginError) {
        setAuthError(loginError.message);
      } else {
        setSession(data.session);
        setPassword("");
      }
    } catch (loginError) {
      setAuthError(loginError.message || "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    if (!supabaseClient) return;
    setBusy(true);
    try {
      const { error: logoutError } = await supabaseClient.auth.signOut();
      if (logoutError) setError(logoutError.message);
      else {
        setSession(null);
        setAdminState("signed-out");
        setError("");
        setNotice("");
      }
    } catch (logoutError) {
      setError(logoutError.message || "Could not sign out.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshMenuData() {
    const adminData = await getAdminData();
    setCategories(adminData.categories);
    setItems(adminData.items);
  }

  function startNewItem() {
    setEditingItemId(null);
    setDraft(emptyDraft(categories[0]?.id));
    setPhotoFile(null);
    setPhotoPreview("");
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function startEditItem(item) {
    setEditingItemId(item.id);
    setDraft({
      name: item.name,
      price: String(item.price),
      description: item.description,
      category_id: String(item.category_id),
      is_vegetarian: item.is_vegetarian,
      is_available: item.is_available,
      image_url: item.image_url,
    });
    setPhotoFile(null);
    setPhotoPreview(item.image_url);
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  async function saveItem(event) {
    event.preventDefault();
    if (!supabaseClient) return;

    const price = Number(draft.price);
    if (!draft.name.trim() || !Number.isFinite(price) || price < 0 || !draft.category_id) {
      setError("Enter an item name, a valid price, and a category.");
      return;
    }
    if (!photoFile && !draft.image_url) {
      setError("Choose a photo for this menu item.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    try {
      let imageUrl = draft.image_url;
      if (photoFile) {
        const compressedPhoto = await compressPhoto(photoFile);
        const filePath = `${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
        const { error: uploadError } = await supabaseClient.storage
          .from("menu-photos")
          .upload(filePath, compressedPhoto, {
            contentType: "image/jpeg",
            upsert: false,
          });
        if (uploadError) throw uploadError;
        imageUrl = supabaseClient.storage
          .from("menu-photos")
          .getPublicUrl(filePath).data.publicUrl;
      }

      const itemData = {
        name: draft.name.trim(),
        price,
        description: draft.description.trim(),
        category_id: Number(draft.category_id),
        is_vegetarian: draft.is_vegetarian,
        is_available: draft.is_available,
        image_url: imageUrl,
      };
      const result = editingItemId
        ? await supabaseClient
            .from("menu_items")
            .update(itemData)
            .eq("id", editingItemId)
        : await supabaseClient.from("menu_items").insert(itemData);
      if (result.error) throw result.error;

      await refreshMenuData();
      setFormOpen(false);
      setPhotoFile(null);
      setPhotoPreview("");
      setNotice(editingItemId ? "Menu item updated." : "Menu item added.");
    } catch (saveError) {
      setError(saveError.message || "Could not save this menu item.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Delete "${item.name}" from the menu?`)) return;
    if (!supabaseClient) return;
    setBusyItemId(item.id);
    setError("");
    setNotice("");
    try {
      const { error: deleteError } = await supabaseClient
        .from("menu_items")
        .delete()
        .eq("id", item.id);
      if (deleteError) throw deleteError;
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setNotice(`${item.name} was deleted.`);
    } catch (deleteError) {
      setError(deleteError.message || "Could not delete this menu item.");
    } finally {
      setBusyItemId(null);
    }
  }

  async function toggleAvailability(item) {
    if (!supabaseClient) return;
    setBusyItemId(item.id);
    setError("");
    setNotice("");
    const nextAvailable = !item.is_available;
    try {
      const { error: updateError } = await supabaseClient
        .from("menu_items")
        .update({ is_available: nextAvailable })
        .eq("id", item.id);
      if (updateError) throw updateError;
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, is_available: nextAvailable } : entry,
        ),
      );
    } catch (updateError) {
      setError(updateError.message || "Could not update availability.");
    } finally {
      setBusyItemId(null);
    }
  }

  async function addCategory(event) {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name || !supabaseClient) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data, error: insertError } = await supabaseClient
        .from("menu_categories")
        .insert({
          name,
          sort_order: categories.length
            ? Math.max(...categories.map((category) => category.sort_order)) + 1
            : 0,
        })
        .select("id, name, sort_order")
        .single();
      if (insertError) throw insertError;
      setCategories((current) => [...current, data].sort((a, b) => a.sort_order - b.sort_order));
      setCategoryName("");
      setNotice("Category added.");
    } catch (insertError) {
      setError(insertError.message || "Could not add this category.");
    } finally {
      setBusy(false);
    }
  }

  async function renameCategory(category) {
    const name = editingCategoryName.trim();
    if (!name || !supabaseClient) return;
    setBusyCategoryId(category.id);
    setError("");
    setNotice("");
    try {
      const { error: updateError } = await supabaseClient
        .from("menu_categories")
        .update({ name })
        .eq("id", category.id);
      if (updateError) throw updateError;
      setCategories((current) =>
        current.map((entry) =>
          entry.id === category.id ? { ...entry, name } : entry,
        ),
      );
      setItems((current) =>
        current.map((item) =>
          item.category_id === category.id
            ? { ...item, category_name: name }
            : item,
        ),
      );
      setEditingCategoryId(null);
      setNotice("Category renamed.");
    } catch (updateError) {
      setError(updateError.message || "Could not rename this category.");
    } finally {
      setBusyCategoryId(null);
    }
  }

  async function moveCategory(category, direction) {
    if (!supabaseClient) return;
    const currentIndex = categories.findIndex((entry) => entry.id === category.id);
    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= categories.length) return;

    const reordered = [...categories];
    [reordered[currentIndex], reordered[nextIndex]] = [
      reordered[nextIndex],
      reordered[currentIndex],
    ];
    setBusyCategoryId(category.id);
    setError("");
    setNotice("");
    try {
      for (const [index, entry] of reordered.entries()) {
        const { error: orderError } = await supabaseClient
          .from("menu_categories")
          .update({ sort_order: index })
          .eq("id", entry.id);
        if (orderError) throw orderError;
      }
      setCategories(reordered.map((entry, index) => ({ ...entry, sort_order: index })));
      setNotice("Category order updated.");
    } catch (orderError) {
      setError(orderError.message || "Could not reorder categories.");
      try {
        await refreshMenuData();
      } catch (refreshError) {
        setError(`${orderError.message} ${refreshError.message}`);
      }
    }
    setBusyCategoryId(null);
  }

  async function saveRestaurantSettings(event) {
    event.preventDefault();
    if (!supabaseClient) return;

    const name = settingsDraft.restaurant_name.trim();
    const whatsappNumber = settingsDraft.whatsapp_number.trim();
    if (!name) {
      setError("Enter a restaurant name.");
      return;
    }
    if (whatsappNumber && !/^\d{8,15}$/.test(whatsappNumber)) {
      setError("Enter the WhatsApp number with country code and digits only.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      let logoUrl = settingsDraft.logo_url.trim();
      if (logoFile) {
        const compressedPhoto = await compressPhoto(logoFile);
        const filePath = `restaurant-logo/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
        const { error: uploadError } = await supabaseClient.storage
          .from("menu-photos")
          .upload(filePath, compressedPhoto, {
            contentType: "image/jpeg",
            upsert: false,
          });
        if (uploadError) throw uploadError;
        logoUrl = supabaseClient.storage
          .from("menu-photos")
          .getPublicUrl(filePath).data.publicUrl;
      }

      const savedSettings = {
        id: 1,
        restaurant_name: name,
        logo_url: logoUrl || null,
        whatsapp_number: whatsappNumber || null,
      };
      const { error: saveError } = await supabaseClient
        .from("restaurant_settings")
        .upsert(savedSettings, { onConflict: "id" });
      if (saveError) throw saveError;

      const nextSettings = {
        restaurant_name: name,
        logo_url: logoUrl,
        whatsapp_number: whatsappNumber,
      };
      setRestaurantSettings(nextSettings);
      setSettingsDraft(nextSettings);
      setLogoFile(null);
      setLogoPreview(logoUrl);
      setNotice("Restaurant settings saved.");
    } catch (saveError) {
      setError(saveError.message || "Could not save restaurant settings.");
    } finally {
      setBusy(false);
    }
  }

  const groupedItems = useMemo(
    () => categories.map((category) => ({
      category,
      items: items.filter((item) => item.category_id === category.id),
    })),
    [categories, items],
  );
  const isQrRoute = window.location.pathname.replace(/\/+$/, "") === "/admin/qr";

  if (!authReady) {
    return (
      <div className="admin-screen">
        <div className="admin-auth-card admin-auth-card--checking"><span className="admin-spinner" />Checking admin session...</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="admin-screen">
        <header className="admin-topbar">
          <a className="admin-brand" href="/">JUNIPER <i>&</i> STONE</a>
          <a className="admin-back-link" href="/"><ArrowLeft size={15} /> Customer menu</a>
        </header>
        <main className="admin-auth-card">
          {demoMode && (
            <div className="admin-demo-banner">Demo mode: connect Supabase to save changes</div>
          )}
          <span className="admin-eyebrow">RESTAURANT ADMIN</span>
          <h1>Welcome back.</h1>
          <p>Sign in with your restaurant admin account to manage the menu.</p>
          {demoMode ? (
            <div className="admin-demo-message">
              Admin sign-in is unavailable until Supabase is configured. Add your project URL and anon key to <code>.env.local</code>, then restart the app.
            </div>
          ) : (
            <form className="admin-login-form" onSubmit={handleLogin}>
              <label>
                Email address
                <input
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              {authError && <p className="admin-error" role="alert">{authError}</p>}
              <button className="admin-primary-button" type="submit" disabled={busy}>
                {busy ? "Signing in..." : "Sign in"}
              </button>
            </form>
          )}
          {demoMode && authError && <p className="admin-error" role="alert">{authError}</p>}
        </main>
      </div>
    );
  }

  if (adminState === "checking" || adminState === "signed-out") {
    return (
      <div className="admin-screen">
        <div className="admin-auth-card admin-auth-card--checking"><span className="admin-spinner" />Verifying admin access...</div>
      </div>
    );
  }

  if (adminState !== "ready") {
    return (
      <div className="admin-screen">
        <header className="admin-topbar">
          <a className="admin-brand" href="/">JUNIPER <i>&</i> STONE</a>
          <button className="admin-logout" onClick={handleLogout} disabled={busy}>
            <LogOut size={15} /> Log out
          </button>
        </header>
        <main className="admin-auth-card">
          <span className="admin-eyebrow">ADMIN ACCESS</span>
          <h1>{adminState === "denied" ? "Not on the list." : "We hit a snag."}</h1>
          <p>
            {adminState === "denied"
              ? "This account is signed in, but it does not have menu administrator access."
              : error || "Could not verify your admin account."}
          </p>
          {adminState === "error" && error && <p className="admin-error" role="alert">{error}</p>}
        </main>
      </div>
    );
  }

  if (isQrRoute) {
    return (
      <div className="admin-screen admin-screen--panel">
        <header className="admin-topbar">
          <a className="admin-brand" href="/">JUNIPER <i>&</i> STONE <span>ADMIN</span></a>
          <div className="admin-topbar__actions">
            <a className="admin-back-link" href="/admin"><ArrowLeft size={15} /> Menu admin</a>
            <a className="admin-back-link" href="/">Customer menu</a>
            <button className="admin-logout" onClick={handleLogout} disabled={busy}>
              <LogOut size={15} /> Log out
            </button>
          </div>
        </header>
        <AdminQr restaurantName={restaurantSettings.restaurant_name} />
      </div>
    );
  }

  return (
    <div className="admin-screen admin-screen--panel">
      <header className="admin-topbar">
        <a className="admin-brand" href="/">JUNIPER <i>&</i> STONE <span>ADMIN</span></a>
        <div className="admin-topbar__actions">
          <a className="admin-back-link" href="/admin/qr"><QrCode size={15} /> Table QR codes</a>
          <a className="admin-back-link" href="/"><ArrowLeft size={15} /> Customer menu</a>
          <button className="admin-logout" onClick={handleLogout} disabled={busy}>
            <LogOut size={15} /> Log out
          </button>
        </div>
      </header>

      <main className="admin-content">
        <div className="admin-heading">
          <div>
            <span className="admin-eyebrow">YOUR RESTAURANT</span>
            <h1>Menu management</h1>
            <p>Keep your menu fresh, one good dish at a time.</p>
          </div>
          <button className="admin-primary-button admin-add-item" onClick={startNewItem}>
            <Plus size={16} /> Add menu item
          </button>
        </div>

        {error && <div className="admin-error-banner" role="alert">{error}</div>}
        {notice && <div className="admin-notice-banner" role="status"><Check size={15} />{notice}</div>}

        <section className="admin-settings-panel">
          <div className="admin-section-heading">
            <div>
              <span className="admin-eyebrow">YOUR BRAND</span>
              <h2>Restaurant settings</h2>
            </div>
          </div>
          <form className="admin-settings-form" onSubmit={saveRestaurantSettings}>
            <label className="admin-field">
              Restaurant name
              <input
                required
                maxLength={100}
                value={settingsDraft.restaurant_name}
                onChange={(event) => setSettingsDraft({
                  ...settingsDraft,
                  restaurant_name: event.target.value,
                })}
              />
            </label>
            <label className="admin-field">
              WhatsApp number
              <input
                type="tel"
                maxLength={15}
                placeholder="919876543210"
                value={settingsDraft.whatsapp_number}
                onChange={(event) => setSettingsDraft({
                  ...settingsDraft,
                  whatsapp_number: event.target.value,
                })}
              />
              <small>Country code and digits only. Leave blank to use VITE_WHATSAPP_NUMBER.</small>
            </label>
            <div className="admin-settings-logo">
              <label className="admin-field">
                Logo image URL
                <input
                  type="url"
                  placeholder="https://..."
                  value={settingsDraft.logo_url}
                  onChange={(event) => {
                    setLogoFile(null);
                    setLogoPreview(event.target.value);
                    setSettingsDraft({
                      ...settingsDraft,
                      logo_url: event.target.value,
                    });
                  }}
                />
              </label>
              <label className="admin-logo-upload">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    setLogoFile(file);
                    setSettingsDraft({ ...settingsDraft, logo_url: "" });
                    setLogoPreview(URL.createObjectURL(file));
                  }}
                />
                <Upload size={15} /> Upload logo
              </label>
              {logoPreview && (
                <div className="admin-logo-preview">
                  <img src={logoPreview} alt="Restaurant logo preview" />
                  <button
                    type="button"
                    className="admin-icon-button"
                    aria-label="Remove restaurant logo"
                    onClick={() => {
                      setLogoFile(null);
                      setLogoPreview("");
                      setSettingsDraft({ ...settingsDraft, logo_url: "" });
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
            <button className="admin-primary-button" type="submit" disabled={busy}>
              {busy ? <><Upload size={15} /> Saving...</> : <><Save size={15} /> Save settings</>}
            </button>
          </form>
        </section>

        <section className="admin-category-panel">
          <div className="admin-section-heading">
            <div>
              <span className="admin-eyebrow">ORGANIZE</span>
              <h2>Categories</h2>
            </div>
            <span className="admin-count">{categories.length} categories</span>
          </div>
          <form className="admin-category-add" onSubmit={addCategory}>
            <input
              aria-label="New category name"
              placeholder="Add a category"
              maxLength={40}
              value={categoryName}
              onChange={(event) => setCategoryName(event.target.value)}
            />
            <button type="submit" disabled={busy || !categoryName.trim()}>
              <Plus size={15} /> Add category
            </button>
          </form>
          <div className="admin-category-list">
            {categories.map((category, index) => (
              <div className="admin-category-row" key={category.id}>
                {editingCategoryId === category.id ? (
                  <>
                    <input
                      aria-label={`Rename ${category.name}`}
                      value={editingCategoryName}
                      maxLength={40}
                      onChange={(event) => setEditingCategoryName(event.target.value)}
                    />
                    <button
                      className="admin-icon-button"
                      aria-label={`Save ${category.name}`}
                      disabled={busyCategoryId === category.id}
                      onClick={() => renameCategory(category)}
                    >
                      <Save size={15} />
                    </button>
                    <button
                      className="admin-icon-button"
                      aria-label="Cancel category rename"
                      onClick={() => setEditingCategoryId(null)}
                    >
                      <X size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <span>{category.name}</span>
                    <div className="admin-category-actions">
                      <button
                        className="admin-icon-button"
                        aria-label={`Move ${category.name} up`}
                        disabled={index === 0 || busyCategoryId === category.id}
                        onClick={() => moveCategory(category, -1)}
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        className="admin-icon-button"
                        aria-label={`Move ${category.name} down`}
                        disabled={index === categories.length - 1 || busyCategoryId === category.id}
                        onClick={() => moveCategory(category, 1)}
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        className="admin-icon-button"
                        aria-label={`Edit ${category.name}`}
                        onClick={() => {
                          setEditingCategoryId(category.id);
                          setEditingCategoryName(category.name);
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="admin-menu-section">
          <div className="admin-section-heading">
            <div>
              <span className="admin-eyebrow">THE GOOD STUFF</span>
              <h2>Menu items</h2>
            </div>
            <span className="admin-count">{items.length} items</span>
          </div>
          {groupedItems.map(({ category, items: categoryItems }) => (
            <section className="admin-menu-group" key={category.id}>
              <div className="admin-menu-group__heading">
                <h3>{category.name}</h3>
                <span>{categoryItems.length}</span>
              </div>
              {categoryItems.length === 0 ? (
                <p className="admin-empty-category">No dishes here yet.</p>
              ) : (
                <div className="admin-item-list">
                  {categoryItems.map((item) => (
                    <article
                      className={`admin-item-row ${item.is_available ? "" : "is-unavailable"}`}
                      key={item.id}
                    >
                      <img src={item.image_url} alt="" />
                      <div className="admin-item-info">
                        <div className="admin-item-title">
                          <span className={`admin-dietary ${item.is_vegetarian ? "is-veg" : "is-nonveg"}`}>
                            <Leaf size={12} />
                          </span>
                          <h4>{item.name}</h4>
                        </div>
                        <p>{item.description || "No description"}</p>
                        <strong>{money.format(item.price)}</strong>
                      </div>
                      <button
                        className={`admin-availability ${item.is_available ? "is-available" : ""}`}
                        role="switch"
                        aria-checked={item.is_available}
                        disabled={busyItemId === item.id}
                        onClick={() => toggleAvailability(item)}
                      >
                        <span className="admin-switch"><span /></span>
                        <span>Available</span>
                      </button>
                      <div className="admin-row-actions">
                        <button
                          className="admin-icon-button"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => startEditItem(item)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="admin-icon-button admin-delete-button"
                          aria-label={`Delete ${item.name}`}
                          disabled={busyItemId === item.id}
                          onClick={() => deleteItem(item)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
        </section>
      </main>

      {formOpen && (
        <div className="admin-modal-backdrop" role="presentation">
          <section className="admin-item-form-wrap" role="dialog" aria-modal="true" aria-labelledby="item-form-title">
            <div className="admin-form-heading">
              <div>
                <span className="admin-eyebrow">{editingItemId ? "MAKE IT JUST RIGHT" : "ADD TO THE TABLE"}</span>
                <h2 id="item-form-title">{editingItemId ? "Edit menu item" : "New menu item"}</h2>
              </div>
              <button
                className="admin-icon-button"
                aria-label="Close form"
                onClick={() => setFormOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form className="admin-item-form" onSubmit={saveItem}>
              <div className="admin-form-grid">
                <label className="admin-field admin-field--wide">
                  Item name
                  <input
                    required
                    maxLength={100}
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  />
                </label>
                <label className="admin-field">
                  Price (₹)
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={draft.price}
                    onChange={(event) => setDraft({ ...draft, price: event.target.value })}
                  />
                </label>
                <label className="admin-field">
                  Category
                  <select
                    required
                    value={draft.category_id}
                    onChange={(event) => setDraft({ ...draft, category_id: event.target.value })}
                  >
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                </label>
                <label className="admin-field admin-field--wide">
                  Description
                  <textarea
                    rows="3"
                    maxLength={240}
                    value={draft.description}
                    onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                  />
                </label>
                <label className="admin-field">
                  Dietary type
                  <select
                    value={draft.is_vegetarian ? "veg" : "nonveg"}
                    onChange={(event) => setDraft({
                      ...draft,
                      is_vegetarian: event.target.value === "veg",
                    })}
                  >
                    <option value="veg">Vegetarian</option>
                    <option value="nonveg">Non-vegetarian</option>
                  </select>
                </label>
                <label className="admin-available-field">
                  <input
                    type="checkbox"
                    checked={draft.is_available}
                    onChange={(event) => setDraft({
                      ...draft,
                      is_available: event.target.checked,
                    })}
                  />
                  Available to order
                </label>
              </div>

              <div className="admin-photo-field">
                <span className="admin-field__label">Photo</span>
                {photoPreview ? (
                  <div className="admin-photo-preview">
                    <img src={photoPreview} alt="Menu item preview" />
                    <button
                      type="button"
                      className="admin-icon-button"
                      aria-label="Remove selected photo"
                      onClick={() => {
                        setPhotoFile(null);
                        setPhotoPreview("");
                        setDraft({ ...draft, image_url: "" });
                      }}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ) : (
                  <label className="admin-upload-box">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        setPhotoFile(file);
                        setDraft({ ...draft, image_url: "" });
                        setPhotoPreview(URL.createObjectURL(file));
                      }}
                    />
                    <ImagePlus size={22} />
                    <span>Choose a photo from your device</span>
                    <small>Images are resized and compressed before upload.</small>
                  </label>
                )}
              </div>

              {error && <p className="admin-error" role="alert">{error}</p>}
              <div className="admin-form-actions">
                <button
                  className="admin-secondary-button"
                  type="button"
                  onClick={() => setFormOpen(false)}
                  disabled={busy}
                >
                  Cancel
                </button>
                <button className="admin-primary-button" type="submit" disabled={busy}>
                  {busy ? <><Upload size={15} /> Saving...</> : <><Save size={15} /> Save item</>}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default Admin;
