document.addEventListener("DOMContentLoaded", () => {
  // Persistent State
  let products = JSON.parse(localStorage.getItem("lnj_products")) || [...DEFAULT_JEWELLERY_CATALOGUE];
  let storeSettings = JSON.parse(localStorage.getItem("lnj_settings")) || { ...DEFAULT_STORE_SETTINGS };
  let deliveryStaff = JSON.parse(localStorage.getItem("lnj_delivery_staff")) || [...DEFAULT_DELIVERY_STAFF];
  let currentUser = JSON.parse(localStorage.getItem("lnj_user")) || null;
  let cart = JSON.parse(localStorage.getItem("lnj_cart")) || [];
  let orders = JSON.parse(localStorage.getItem("lnj_orders")) || [];

  let activeCategory = "All";
  let searchQuery = "";

  // Core DOM Elements
  const productGrid = document.getElementById("productGrid");
  const filterBtns = document.querySelectorAll(".filter-btn");
  const categoryCards = document.querySelectorAll(".category-card");
  const searchToggle = document.getElementById("searchToggle");
  const searchDrawer = document.getElementById("searchDrawer");
  const searchClose = document.getElementById("searchClose");
  const searchInput = document.getElementById("searchInput");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const mainNav = document.getElementById("mainNav");
  const toastMsg = document.getElementById("toastMsg");

  // Header & Role Buttons
  const accountTriggerBtn = document.getElementById("accountTriggerBtn");
  const accountLabel = document.getElementById("accountLabel");
  const openOwnerDashboardBtn = document.getElementById("openOwnerDashboardBtn");
  const openDeliveryDashboardBtn = document.getElementById("openDeliveryDashboardBtn");
  const footerOwnerLoginLink = document.getElementById("footerOwnerLoginLink");
  const footerDeliveryLoginLink = document.getElementById("footerDeliveryLoginLink");

  // Auth Modal Elements
  const authModal = document.getElementById("authModal");
  const authModalClose = document.getElementById("authModalClose");
  const authTabs = document.querySelectorAll(".auth-tab");
  const customerAuthForm = document.getElementById("customerAuthForm");
  const ownerAuthForm = document.getElementById("ownerAuthForm");
  const deliveryAuthForm = document.getElementById("deliveryAuthForm");
  const ownerLoginError = document.getElementById("ownerLoginError");
  const deliveryLoginError = document.getElementById("deliveryLoginError");
  const loggedInProfileBox = document.getElementById("loggedInProfileBox");
  const logoutBtn = document.getElementById("logoutBtn");
  const profileOpenOwnerBtn = document.getElementById("profileOpenOwnerBtn");
  const profileOpenDeliveryBtn = document.getElementById("profileOpenDeliveryBtn");

  // Owner Dashboard Modal Elements
  const ownerDashboardModal = document.getElementById("ownerDashboardModal");
  const dashboardClose = document.getElementById("dashboardClose");
  const dashTabs = document.querySelectorAll(".dash-tab");
  const dashPanes = document.querySelectorAll(".dash-pane");
  const productEditorForm = document.getElementById("productEditorForm");
  const dashProductList = document.getElementById("dashProductList");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const siteSettingsForm = document.getElementById("siteSettingsForm");
  const resetStoreDefaultsBtn = document.getElementById("resetStoreDefaultsBtn");
  const addStaffForm = document.getElementById("addStaffForm");

  // Delivery Desk Modal Elements
  const deliveryDashboardModal = document.getElementById("deliveryDashboardModal");
  const deliveryDashboardClose = document.getElementById("deliveryDashboardClose");

  // Product Detail & Checkout Modals
  const productModal = document.getElementById("productModal");
  const modalClose = document.getElementById("modalClose");
  const modalContent = document.getElementById("modalContent");

  const checkoutModal = document.getElementById("checkoutModal");
  const checkoutModalClose = document.getElementById("checkoutModalClose");
  const checkoutSummaryBox = document.getElementById("checkoutSummaryBox");
  const placeOrderForm = document.getElementById("placeOrderForm");

  // Cart Drawer Elements
  const cartDrawer = document.getElementById("cartDrawer");
  const cartBackdrop = document.getElementById("cartBackdrop");
  const cartOpenBtn = document.getElementById("cartOpenBtn");
  const cartCloseBtn = document.getElementById("cartCloseBtn");
  const cartItemsContainer = document.getElementById("cartItemsContainer");
  const cartCount = document.getElementById("cartCount");
  const cartTotalAmount = document.getElementById("cartTotalAmount");
  const checkoutBtn = document.getElementById("checkoutBtn");

  function formatINR(amount) {
    return "₹" + Number(amount).toLocaleString("en-IN");
  }

  function getTimestamp() {
    return new Date().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  }

  function showToast(message) {
    toastMsg.textContent = message;
    toastMsg.classList.add("show");
    setTimeout(() => toastMsg.classList.remove("show"), 3200);
  }

  function saveProducts() {
    localStorage.setItem("lnj_products", JSON.stringify(products));
    renderProducts();
    if (currentUser && currentUser.role === "owner") {
      renderDashboardProducts();
    }
  }

  function saveOrders() {
    localStorage.setItem("lnj_orders", JSON.stringify(orders));
  }

  function applyStoreSettings() {
    document.getElementById("displayRate22k").textContent = `${formatINR(storeSettings.rate22k)} / gm`;
    document.getElementById("displayRate24k").textContent = `${formatINR(storeSettings.rate24k)} / gm`;
    document.getElementById("storeAddressDisplay").textContent = storeSettings.address;
    document.getElementById("storePhoneDisplay").textContent = storeSettings.phone;
    document.getElementById("heroTitleDisplay").textContent = storeSettings.heroTitle;
    document.getElementById("heroImgDisplay").src = storeSettings.heroImg;
    document.getElementById("founderImgDisplay").src = storeSettings.founderImg;
    document.getElementById("founderQuoteDisplay").textContent = storeSettings.founderQuote;
  }

  function readImageFile(fileInput, fallbackUrl) {
    return new Promise((resolve) => {
      if (fileInput && fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.readAsDataURL(fileInput.files[0]);
      } else {
        resolve(fallbackUrl);
      }
    });
  }

  // =========================================================================
  // 1. RENDER PUBLIC CATALOGUE
  // =========================================================================
  function renderProducts() {
    const isOwner = currentUser && currentUser.role === "owner";

    const filtered = products.filter((item) => {
      const matchesCat = activeCategory === "All" || item.category === activeCategory;
      const matchesQuery =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesQuery;
    });

    if (filtered.length === 0) {
      productGrid.innerHTML = `<p style="grid-column: 1/-1; text-align:center; color:#5E564E; padding: 32px 0;">No ornaments matched your search.</p>`;
      return;
    }

    productGrid.innerHTML = filtered
      .map(
        (item) => `
      <article class="product-card">
        <div class="product-img-box" onclick="openProductModal('${item.id}')">
          <span class="purity-pill">${item.purity}</span>
          ${
            isOwner
              ? `<button class="quick-edit-pill" onclick="event.stopPropagation(); openOwnerEditProduct('${item.id}')">✎ Edit</button>`
              : ""
          }
          <img src="${item.image}" alt="${item.name}" loading="lazy" />
        </div>
        <div class="product-details">
          <span class="product-cat">${item.category} &bull; ${item.netWeightGm}g</span>
          <h3 class="product-title" onclick="openProductModal('${item.id}')">${item.name}</h3>
          <p class="product-specs">${item.description}</p>
          <div class="product-price-row">
            <span class="price-tag">${formatINR(item.price)}</span>
            <div class="card-actions">
              <button class="btn-sm ghost" onclick="openProductModal('${item.id}')">Breakup</button>
              <button class="btn-sm solid" onclick="addToCart('${item.id}')">Add</button>
            </div>
          </div>
        </div>
      </article>
    `
      )
      .join("");
  }

  // =========================================================================
  // 2. 3-ROLE AUTHENTICATION (CUSTOMER / OWNER / DELIVERY STAFF)
  // =========================================================================
  function updateAuthUI() {
    openOwnerDashboardBtn.classList.add("hidden");
    openDeliveryDashboardBtn.classList.add("hidden");

    if (!currentUser) {
      accountLabel.textContent = "Login";
    } else if (currentUser.role === "owner") {
      accountLabel.textContent = "Lakshmi Narayan (Owner)";
      openOwnerDashboardBtn.classList.remove("hidden");
    } else if (currentUser.role === "delivery") {
      accountLabel.textContent = `${currentUser.name} (${currentUser.staffId})`;
      openDeliveryDashboardBtn.classList.remove("hidden");
    } else {
      accountLabel.textContent = currentUser.name.split(" ")[0];
    }
    renderProducts();
  }

  function openAuthModal(defaultRole = "customer") {
    authModal.classList.add("open");
    ownerLoginError.textContent = "";
    deliveryLoginError.textContent = "";

    if (currentUser) {
      document.querySelector(".auth-tabs").classList.add("hidden");
      customerAuthForm.classList.add("hidden");
      ownerAuthForm.classList.add("hidden");
      deliveryAuthForm.classList.add("hidden");
      loggedInProfileBox.classList.remove("hidden");

      profileOpenOwnerBtn.classList.add("hidden");
      profileOpenDeliveryBtn.classList.add("hidden");

      document.getElementById("authTitle").textContent = "Account Overview";
      document.getElementById("profileGreeting").textContent = `Namaste, ${currentUser.name}`;

      if (currentUser.role === "owner") {
        document.getElementById("profileRoleDesc").textContent =
          "Signed in as Store Proprietor (Lakshmi Narayan). Full control over catalogue, staff & delivery audit logs.";
        profileOpenOwnerBtn.classList.remove("hidden");
        document.getElementById("customerOrdersSection").innerHTML = "";
      } else if (currentUser.role === "delivery") {
        document.getElementById("profileRoleDesc").textContent =
          `Signed in as Authorized Delivery Executive (ID: ${currentUser.staffId}).`;
        profileOpenDeliveryBtn.classList.remove("hidden");
        document.getElementById("customerOrdersSection").innerHTML = "";
      } else {
        document.getElementById("profileRoleDesc").textContent = `Signed in as Valued Customer (${currentUser.contact})`;
        renderCustomerOrderHistory();
      }
    } else {
      document.querySelector(".auth-tabs").classList.remove("hidden");
      loggedInProfileBox.classList.add("hidden");
      document.getElementById("authTitle").textContent = "Sign In to Your Account";
      switchAuthTab(defaultRole);
    }
  }

  function switchAuthTab(role) {
    authTabs.forEach((t) => t.classList.toggle("active", t.dataset.role === role));
    customerAuthForm.classList.add("hidden");
    ownerAuthForm.classList.add("hidden");
    deliveryAuthForm.classList.add("hidden");

    if (role === "owner") {
      ownerAuthForm.classList.remove("hidden");
    } else if (role === "delivery") {
      deliveryAuthForm.classList.remove("hidden");
    } else {
      customerAuthForm.classList.remove("hidden");
    }
  }

  authTabs.forEach((tab) => {
    tab.addEventListener("click", () => switchAuthTab(tab.dataset.role));
  });

  accountTriggerBtn.addEventListener("click", () => openAuthModal("customer"));
  footerOwnerLoginLink.addEventListener("click", (e) => {
    e.preventDefault();
    openAuthModal("owner");
  });
  footerDeliveryLoginLink.addEventListener("click", (e) => {
    e.preventDefault();
    openAuthModal("delivery");
  });
  authModalClose.addEventListener("click", () => authModal.classList.remove("open"));

  // Customer Login
  customerAuthForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("custLoginName").value.trim();
    const contact = document.getElementById("custLoginEmail").value.trim();
    currentUser = { role: "customer", name, contact };
    localStorage.setItem("lnj_user", JSON.stringify(currentUser));
    updateAuthUI();
    authModal.classList.remove("open");
    showToast(`Welcome, ${name}! You can now place insured orders.`);
  });

  // Owner Login (Lakshmi Narayan)
  ownerAuthForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const uid = document.getElementById("ownerUsername").value.trim().toLowerCase();
    const pass = document.getElementById("ownerPassword").value.trim();

    if ((uid === "lakshminarayan" || uid === "owner") && pass === "admin1984") {
      currentUser = { role: "owner", name: "Lakshmi Narayan" };
      localStorage.setItem("lnj_user", JSON.stringify(currentUser));
      updateAuthUI();
      authModal.classList.remove("open");
      showToast("Welcome back, Lakshmi Narayan! Store & Delivery Control unlocked.");
      openOwnerDashboard();
    } else {
      ownerLoginError.textContent = "Invalid Owner ID or Password. Use lakshminarayan / admin1984.";
    }
  });

  // Delivery Staff Login
  deliveryAuthForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const staffIdInput = document.getElementById("deliveryStaffId").value.trim().toUpperCase();
    const pinInput = document.getElementById("deliveryStaffPin").value.trim();

    const matchedAgent = deliveryStaff.find(
      (s) => s.staffId.toUpperCase() === staffIdInput && s.pin === pinInput
    );

    if (matchedAgent) {
      currentUser = {
        role: "delivery",
        staffId: matchedAgent.staffId,
        name: matchedAgent.name,
        phone: matchedAgent.phone
      };
      localStorage.setItem("lnj_user", JSON.stringify(currentUser));
      updateAuthUI();
      authModal.classList.remove("open");
      showToast(`Signed in to Delivery Desk as ${matchedAgent.name} (${matchedAgent.staffId}).`);
      openDeliveryDashboard();
    } else {
      deliveryLoginError.textContent = "Invalid Staff ID or PIN. Default: DEL-01 / PIN: 1234";
    }
  });

  logoutBtn.addEventListener("click", () => {
    currentUser = null;
    localStorage.removeItem("lnj_user");
    updateAuthUI();
    authModal.classList.remove("open");
    showToast("You have been signed out.");
  });

  profileOpenOwnerBtn.addEventListener("click", () => {
    authModal.classList.remove("open");
    openOwnerDashboard();
  });

  profileOpenDeliveryBtn.addEventListener("click", () => {
    authModal.classList.remove("open");
    openDeliveryDashboard();
  });

  // =========================================================================
  // 3. OWNER STORE EDITOR, STAFF MANAGER & DELIVERY AUDIT LOGS
  // =========================================================================
  function openOwnerDashboard() {
    if (!currentUser || currentUser.role !== "owner") {
      openAuthModal("owner");
      return;
    }
    renderDashboardProducts();
    renderAdminOrders();
    renderDeliveryStaffList();
    populateSettingsForm();
    ownerDashboardModal.classList.add("open");
  }

  openOwnerDashboardBtn.addEventListener("click", openOwnerDashboard);
  dashboardClose.addEventListener("click", () => ownerDashboardModal.classList.remove("open"));

  dashTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      dashTabs.forEach((t) => t.classList.remove("active"));
      dashPanes.forEach((p) => p.classList.add("hidden"));
      tab.classList.add("active");
      document.getElementById(tab.dataset.tab).classList.remove("hidden");
    });
  });

  function renderDashboardProducts() {
    dashProductList.innerHTML = products
      .map(
        (item) => `
      <div class="dash-prod-row">
        <img src="${item.image}" alt="${item.name}" />
        <div class="dash-prod-meta">
          <strong>${item.name}</strong>
          <span>${item.category} &bull; ${item.purity} &bull; ${item.netWeightGm}g &bull; <b>${formatINR(item.price)}</b></span>
        </div>
        <div class="dash-row-actions">
          <button type="button" class="btn-xs edit" onclick="startEditProduct('${item.id}')">Edit</button>
          <button type="button" class="btn-xs del" onclick="deleteProduct('${item.id}')">Delete</button>
        </div>
      </div>
    `
      )
      .join("");
  }

  window.openOwnerEditProduct = function (id) {
    openOwnerDashboard();
    startEditProduct(id);
  };

  window.startEditProduct = function (id) {
    const item = products.find((p) => p.id === id);
    if (!item) return;

    document.getElementById("editorFormHeading").textContent = `Editing: ${item.name}`;
    document.getElementById("editProductId").value = item.id;
    document.getElementById("prodName").value = item.name;
    document.getElementById("prodCategory").value = item.category;
    document.getElementById("prodPurity").value = item.purity;
    document.getElementById("prodWeight").value = item.netWeightGm;
    document.getElementById("prodPrice").value = item.price;
    document.getElementById("prodImageUrl").value = item.image;
    document.getElementById("prodDesc").value = item.description;
    document.getElementById("saveProductBtn").textContent = "Update Item";
    cancelEditBtn.classList.remove("hidden");
  };

  function resetProductEditorForm() {
    productEditorForm.reset();
    document.getElementById("editProductId").value = "";
    document.getElementById("editorFormHeading").textContent = "Add New Jewellery Piece";
    document.getElementById("saveProductBtn").textContent = "Save Jewellery Item";
    cancelEditBtn.classList.add("hidden");
  }

  cancelEditBtn.addEventListener("click", resetProductEditorForm);

  productEditorForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const existingId = document.getElementById("editProductId").value;
    const name = document.getElementById("prodName").value.trim();
    const category = document.getElementById("prodCategory").value;
    const purity = document.getElementById("prodPurity").value.trim();
    const netWeightGm = parseFloat(document.getElementById("prodWeight").value);
    const price = parseInt(document.getElementById("prodPrice").value, 10);
    const description = document.getElementById("prodDesc").value.trim();

    const fileInput = document.getElementById("prodImageFile");
    const urlInput = document.getElementById("prodImageUrl").value.trim();
    const fallbackImg =
      urlInput ||
      "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=800&q=80";
    const image = await readImageFile(fileInput, fallbackImg);

    if (existingId) {
      const idx = products.findIndex((p) => p.id === existingId);
      if (idx !== -1) {
        products[idx] = { ...products[idx], name, category, purity, netWeightGm, price, description, image };
        showToast(`Updated "${name}" successfully.`);
      }
    } else {
      const newId = "LNJ-" + Math.floor(100 + Math.random() * 900);
      products.unshift({ id: newId, name, category, purity, netWeightGm, price, description, image });
      showToast(`Added "${name}" to live catalogue.`);
    }

    saveProducts();
    resetProductEditorForm();
  });

  window.deleteProduct = function (id) {
    products = products.filter((p) => p.id !== id);
    saveProducts();
    showToast("Jewellery item removed from catalogue.");
  };

  // Owner: Manage Delivery Staff Accounts
  function renderDeliveryStaffList() {
    const container = document.getElementById("staffListContainer");
    container.innerHTML = deliveryStaff
      .map(
        (s) => `
      <div class="dash-prod-row">
        <div class="dash-prod-meta">
          <strong>${s.name} (${s.staffId})</strong>
          <span>Phone: ${s.phone} &bull; Login PIN: <code>${s.pin}</code></span>
        </div>
        ${
          s.staffId !== "DEL-01"
            ? `<button type="button" class="btn-xs del" onclick="removeDeliveryStaff('${s.staffId}')">Remove</button>`
            : `<span style="font-size:0.75rem; color:#5E564E;">Primary</span>`
        }
      </div>
    `
      )
      .join("");
  }

  addStaffForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("newStaffName").value.trim();
    const staffId = document.getElementById("newStaffId").value.trim().toUpperCase();
    const pin = document.getElementById("newStaffPin").value.trim();
    const phone = document.getElementById("newStaffPhone").value.trim();

    if (deliveryStaff.some((s) => s.staffId === staffId)) {
      showToast("Staff ID already exists. Choose a unique ID.");
      return;
    }

    deliveryStaff.push({ staffId, name, pin, phone });
    localStorage.setItem("lnj_delivery_staff", JSON.stringify(deliveryStaff));
    renderDeliveryStaffList();
    renderAdminOrders();
    addStaffForm.reset();
    showToast(`Added delivery agent ${name} (${staffId}).`);
  });

  window.removeDeliveryStaff = function (staffId) {
    deliveryStaff = deliveryStaff.filter((s) => s.staffId !== staffId);
    localStorage.setItem("lnj_delivery_staff", JSON.stringify(deliveryStaff));
    renderDeliveryStaffList();
    renderAdminOrders();
    showToast("Delivery agent removed.");
  };

  // Owner: View Orders & Assign Delivery Executive
  window.assignDeliveryAgent = function (orderId, staffId) {
    const order = orders.find((o) => o.orderId === orderId);
    if (!order) return;

    if (!staffId) {
      order.assignedStaffId = "";
      order.assignedStaffName = "Unassigned";
    } else {
      const agent = deliveryStaff.find((s) => s.staffId === staffId);
      order.assignedStaffId = agent.staffId;
      order.assignedStaffName = `${agent.name} (${agent.staffId})`;
      order.history = order.history || [];
      order.history.push(`Assigned to ${order.assignedStaffName} by Owner at ${getTimestamp()}`);
    }

    saveOrders();
    renderAdminOrders();
    showToast(`Delivery assignment updated for ${orderId}.`);
  };

  function renderAdminOrders() {
    const list = document.getElementById("dashOrdersList");
    document.getElementById("dashOrderCount").textContent = orders.length;

    if (orders.length === 0) {
      list.innerHTML = `<p style="color:#5E564E;">No customer orders placed yet.</p>`;
      return;
    }

    list.innerHTML = orders
      .map((o) => {
        const staffOptions = deliveryStaff
          .map(
            (s) =>
              `<option value="${s.staffId}" ${o.assignedStaffId === s.staffId ? "selected" : ""}>${s.name} (${s.staffId})</option>`
          )
          .join("");

        const isDelivered = o.status === "Delivered";
        return `
        <div class="order-admin-card">
          <div>
            <strong>${o.orderId}</strong> &bull; Placed: ${o.date} &bull; <strong style="color:#5C1A24;">${formatINR(o.total)}</strong><br>
            <span>Customer: <b>${o.customerName}</b> (${o.phone})</span><br>
            <span>Delivery Address: ${o.address}</span><br>
            <span>Items: ${o.items.map((i) => i.name).join(", ")}</span>

            <div class="audit-log-box ${isDelivered ? "" : "pending"}">
              <strong>Current Status:</strong> ${o.status}<br>
              ${
                isDelivered
                  ? `<strong>Delivered By:</strong> ${o.deliveredBy} &bull; <strong>Delivered At:</strong> ${o.deliveredAt}`
                  : `<strong>Assigned Agent:</strong> ${o.assignedStaffName || "Not Assigned Yet"} &bull; <strong>Customer OTP:</strong> <code>${o.deliveryOtp}</code>`
              }
            </div>
          </div>

          <div class="delivery-action-box">
            <label>Assign Delivery Staff:</label>
            <select onchange="assignDeliveryAgent('${o.orderId}', this.value)">
              <option value="">-- Select Delivery Executive --</option>
              ${staffOptions}
            </select>
            <p style="font-size:0.75rem; color:#5E564E; margin-top:8px;">
              Payment: ${o.paymentMethod}
            </p>
          </div>
        </div>
      `;
      })
      .join("");
  }

  // Storefront & Gold Rate Settings
  function populateSettingsForm() {
    document.getElementById("setRate22k").value = storeSettings.rate22k;
    document.getElementById("setRate24k").value = storeSettings.rate24k;
    document.getElementById("setAddress").value = storeSettings.address;
    document.getElementById("setPhone").value = storeSettings.phone;
    document.getElementById("setHeroTitle").value = storeSettings.heroTitle;
    document.getElementById("setHeroImg").value = storeSettings.heroImg;
    document.getElementById("setFounderImg").value = storeSettings.founderImg;
    document.getElementById("setFounderQuote").value = storeSettings.founderQuote;
  }

  siteSettingsForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const heroImg = await readImageFile(
      document.getElementById("setHeroFile"),
      document.getElementById("setHeroImg").value.trim()
    );
    const founderImg = await readImageFile(
      document.getElementById("setFounderFile"),
      document.getElementById("setFounderImg").value.trim()
    );

    storeSettings = {
      rate22k: parseInt(document.getElementById("setRate22k").value, 10),
      rate24k: parseInt(document.getElementById("setRate24k").value, 10),
      address: document.getElementById("setAddress").value.trim(),
      phone: document.getElementById("setPhone").value.trim(),
      heroTitle: document.getElementById("setHeroTitle").value.trim(),
      heroImg,
      founderImg,
      founderQuote: document.getElementById("setFounderQuote").value.trim()
    };

    localStorage.setItem("lnj_settings", JSON.stringify(storeSettings));
    applyStoreSettings();
    showToast("Storefront photos, gold rates, and text updated!");
  });

  resetStoreDefaultsBtn.addEventListener("click", () => {
    products = [...DEFAULT_JEWELLERY_CATALOGUE];
    storeSettings = { ...DEFAULT_STORE_SETTINGS };
    localStorage.setItem("lnj_products", JSON.stringify(products));
    localStorage.setItem("lnj_settings", JSON.stringify(storeSettings));
    applyStoreSettings();
    renderProducts();
    renderDashboardProducts();
    populateSettingsForm();
    showToast("Storefront reset to default catalog and photos.");
  });

  // =========================================================================
  // 4. DELIVERY EXECUTIVE DESK (DISPATCH & OTP HANDOVER VERIFICATION)
  // =========================================================================
  function openDeliveryDashboard() {
    if (!currentUser || currentUser.role !== "delivery") {
      openAuthModal("delivery");
      return;
    }
    document.getElementById("deliveryDeskHeading").textContent =
      `Delivery Desk — ${currentUser.name} (${currentUser.staffId})`;
    renderDeliveryDeskOrders();
    deliveryDashboardModal.classList.add("open");
  }

  openDeliveryDashboardBtn.addEventListener("click", openDeliveryDashboard);
  deliveryDashboardClose.addEventListener("click", () => deliveryDashboardModal.classList.remove("open"));

  window.markOutForDelivery = function (orderId) {
    const order = orders.find((o) => o.orderId === orderId);
    if (!order) return;

    order.status = "Out for Delivery";
    order.assignedStaffId = currentUser.staffId;
    order.assignedStaffName = `${currentUser.name} (${currentUser.staffId})`;
    order.dispatchedAt = getTimestamp();
    saveOrders();
    renderDeliveryDeskOrders();
    showToast(`Order ${orderId} marked Out for Delivery by ${currentUser.name}.`);
  };

  window.confirmOtpDelivery = function (orderId) {
    const order = orders.find((o) => o.orderId === orderId);
    if (!order) return;

    const enteredOtp = document.getElementById(`otpInput_${orderId}`).value.trim();
    if (enteredOtp !== String(order.deliveryOtp)) {
      showToast("Incorrect Customer Delivery OTP! Ask the customer for their 4-digit OTP.");
      return;
    }

    order.status = "Delivered";
    order.deliveredBy = `${currentUser.name} (${currentUser.staffId})`;
    order.deliveredAt = getTimestamp();
    saveOrders();
    renderDeliveryDeskOrders();
    showToast(`Handover Verified! Order ${orderId} marked Delivered at ${order.deliveredAt}.`);
  };

  function renderDeliveryDeskOrders() {
    const container = document.getElementById("deliveryOrdersContainer");
    const statsBar = document.getElementById("deliveryStatsBar");

    const pendingCount = orders.filter((o) => o.status !== "Delivered").length;
    const deliveredByMe = orders.filter(
      (o) => o.status === "Delivered" && o.deliveredBy && o.deliveredBy.includes(currentUser.staffId)
    ).length;

    statsBar.innerHTML = `
      <div class="stat-tile">
        <strong>${orders.length}</strong>
        <span>Total Store Orders</span>
      </div>
      <div class="stat-tile">
        <strong>${pendingCount}</strong>
        <span>Pending Deliveries</span>
      </div>
      <div class="stat-tile">
        <strong>${deliveredByMe}</strong>
        <span>Completed by You (${currentUser.staffId})</span>
      </div>
    `;

    if (orders.length === 0) {
      container.innerHTML = `<p style="color:#5E564E;">No orders available for delivery yet.</p>`;
      return;
    }

    container.innerHTML = orders
      .map((o) => {
        const isDelivered = o.status === "Delivered";
        return `
        <div class="order-admin-card">
          <div>
            <strong>${o.orderId}</strong> &bull; Placed: ${o.date}<br>
            <span>Recipient: <b>${o.customerName}</b> (${o.phone})</span><br>
            <span>Address: ${o.address}</span><br>
            <span>Parcel: ${o.items.map((i) => i.name).join(", ")} (<b>${formatINR(o.total)}</b>)</span><br>
            <span>Payment: ${o.paymentMethod}</span>
          </div>

          <div class="delivery-action-box">
            ${
              isDelivered
                ? `<div class="audit-log-box" style="margin-top:0;">
                    <strong>✓ DELIVERED &amp; VERIFIED</strong><br>
                    By: ${o.deliveredBy}<br>
                    Time: ${o.deliveredAt}
                   </div>`
                : `
                  <span style="font-size:0.8rem; font-weight:600; color:#5C1A24;">Status: ${o.status}</span>
                  ${
                    o.status !== "Out for Delivery"
                      ? `<button type="button" class="btn btn-outline full-width" style="margin-top:8px; padding:8px;" onclick="markOutForDelivery('${o.orderId}')">
                          Pick Up &amp; Mark Out for Delivery
                         </button>`
                      : ""
                  }
                  <div style="margin-top:10px;">
                    <label>Enter Customer 4-Digit Delivery OTP:</label>
                    <div class="otp-verify-row">
                      <input type="text" id="otpInput_${o.orderId}" maxlength="4" placeholder="4-digit OTP" />
                      <button type="button" class="btn btn-primary" style="padding:7px 14px;" onclick="confirmOtpDelivery('${o.orderId}')">
                        Complete Handover
                      </button>
                    </div>
                  </div>
                `
            }
          </div>
        </div>
      `;
      })
      .join("");
  }

  // =========================================================================
  // 5. CUSTOMER CART, ORDER PLACEMENT & LIVE TRACKING
  // =========================================================================
  function saveCart() {
    localStorage.setItem("lnj_cart", JSON.stringify(cart));
    updateCartUI();
  }

  window.addToCart = function (id) {
    const item = products.find((p) => p.id === id);
    if (!item) return;
    cart.push(item);
    saveCart();
    showToast(`Added "${item.name}" to your jewellery bag.`);
  };

  window.removeFromCart = function (index) {
    cart.splice(index, 1);
    saveCart();
  };

  function updateCartUI() {
    cartCount.textContent = cart.length;
    if (cart.length === 0) {
      cartItemsContainer.innerHTML = `<p style="color:#5E564E; text-align:center; margin-top:40px;">Your jewellery bag is currently empty.</p>`;
      cartTotalAmount.textContent = "₹0";
      return;
    }

    let total = 0;
    cartItemsContainer.innerHTML = cart
      .map((item, idx) => {
        total += item.price;
        return `
        <div class="cart-item">
          <img src="${item.image}" alt="${item.name}" />
          <div class="cart-item-info">
            <h4>${item.name}</h4>
            <p>${item.purity} &bull; ${item.netWeightGm}g</p>
            <strong>${formatINR(item.price)}</strong><br>
            <button class="remove-item-btn" onclick="removeFromCart(${idx})">Remove</button>
          </div>
        </div>
      `;
      })
      .join("");

    cartTotalAmount.textContent = formatINR(total);
  }

  function openCart() {
    cartDrawer.classList.add("open");
    cartBackdrop.classList.add("open");
  }

  function closeCart() {
    cartDrawer.classList.remove("open");
    cartBackdrop.classList.remove("open");
  }

  cartOpenBtn.addEventListener("click", openCart);
  cartCloseBtn.addEventListener("click", closeCart);
  cartBackdrop.addEventListener("click", closeCart);

  checkoutBtn.addEventListener("click", () => {
    if (cart.length === 0) {
      showToast("Please add at least one ornament to your bag first.");
      return;
    }
    closeCart();

    if (!currentUser) {
      showToast("Please sign in as a customer to place your order.");
      openAuthModal("customer");
      return;
    }

    const total = cart.reduce((sum, item) => sum + item.price, 0);
    checkoutSummaryBox.innerHTML = `
      <strong>Items (${cart.length}):</strong> ${cart.map((i) => i.name).join(", ")}<br>
      <strong style="color:#5C1A24; font-size:1rem;">Total Payable (Incl. GST): ${formatINR(total)}</strong>
    `;

    document.getElementById("orderCustName").value = currentUser.name || "";
    checkoutModal.classList.add("open");
  });

  checkoutModalClose.addEventListener("click", () => checkoutModal.classList.remove("open"));

  placeOrderForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const total = cart.reduce((sum, item) => sum + item.price, 0);
    const deliveryOtp = Math.floor(1000 + Math.random() * 9000);

    const newOrder = {
      orderId: "ORD-" + Math.floor(10000 + Math.random() * 90000),
      date: getTimestamp(),
      customerName: document.getElementById("orderCustName").value.trim(),
      customerContact: currentUser ? currentUser.contact : "",
      phone: document.getElementById("orderCustPhone").value.trim(),
      address: document.getElementById("orderCustAddress").value.trim(),
      paymentMethod: document.getElementById("orderPaymentMethod").value,
      items: [...cart],
      total,
      deliveryOtp,
      assignedStaffId: "DEL-01",
      assignedStaffName: "Ramesh Kumar (DEL-01)",
      status: "Confirmed — Preparing BIS Certificate",
      deliveredBy: null,
      deliveredAt: null
    };

    orders.unshift(newOrder);
    saveOrders();

    cart = [];
    saveCart();
    checkoutModal.classList.remove("open");
    placeOrderForm.reset();
    showToast(`Order ${newOrder.orderId} placed! Your Delivery OTP is ${deliveryOtp}.`);
  });

  function renderCustomerOrderHistory() {
    const container = document.getElementById("customerOrdersSection");
    const myOrders = orders.filter(
      (o) => o.customerContact === currentUser.contact || o.customerName === currentUser.name
    );

    if (myOrders.length === 0) {
      container.innerHTML = `<p style="font-size:0.84rem; color:#5E564E;">No orders placed yet. Explore our catalogue to place your first order.</p>`;
      return;
    }

    container.innerHTML =
      `<h5 style="margin-bottom:8px; font-size:0.85rem;">Your Orders &amp; Delivery Status:</h5>` +
      myOrders
        .map(
          (o) => `
        <div class="mini-order-card">
          <strong>${o.orderId}</strong> &bull; ${o.date} &bull; <strong>${formatINR(o.total)}</strong><br>
          <span>Items: ${o.items.map((i) => i.name).join(", ")}</span><br>
          <span style="color:#1F6E43; font-weight:600;">Status: ${o.status}</span><br>
          ${
            o.status === "Delivered"
              ? `<span style="font-size:0.78rem; color:#5E564E;">Delivered by ${o.deliveredBy} on ${o.deliveredAt}</span>`
              : `<span class="otp-badge">Share Delivery OTP at Handover: ${o.deliveryOtp}</span>`
          }
        </div>
      `
        )
        .join("");
  }

  // =========================================================================
  // 6. PRODUCT PRICE BREAKUP MODAL & NAVIGATION HELPERS
  // =========================================================================
  window.openProductModal = function (id) {
    const item = products.find((p) => p.id === id);
    if (!item) return;

    const preGst = Math.round(item.price / 1.03);
    const gst = item.price - preGst;
    const makingCharges = Math.round(preGst * 0.11);
    const goldAndStone = preGst - makingCharges;

    modalContent.innerHTML = `
      <div class="modal-grid">
        <img src="${item.image}" alt="${item.name}" />
        <div class="modal-info">
          <span class="section-kicker">${item.purity} &bull; SKU: ${item.id}</span>
          <h3>${item.name}</h3>
          <p style="font-size:0.9rem; color:#5E564E;">${item.description}</p>
          <table class="breakup-table">
            <tr>
              <td>Net Metal Weight</td>
              <td>${item.netWeightGm} gms</td>
            </tr>
            <tr>
              <td>Gold &amp; Stone Value</td>
              <td>${formatINR(goldAndStone)}</td>
            </tr>
            <tr>
              <td>Making Charges</td>
              <td>${formatINR(makingCharges)}</td>
            </tr>
            <tr>
              <td>GST (3%)</td>
              <td>${formatINR(gst)}</td>
            </tr>
            <tr class="total-row">
              <td><strong>Final Transparent Price</strong></td>
              <td><strong>${formatINR(item.price)}</strong></td>
            </tr>
          </table>
          <button class="btn btn-primary full-width" onclick="addToCart('${item.id}'); closeProductModal();">
            Add to Jewellery Bag
          </button>
        </div>
      </div>
    `;
    productModal.classList.add("open");
  };

  window.closeProductModal = function () {
    productModal.classList.remove("open");
  };

  modalClose.addEventListener("click", closeProductModal);
  productModal.addEventListener("click", (e) => {
    if (e.target === productModal) closeProductModal();
  });

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeCategory = btn.dataset.category;
      renderProducts();
    });
  });

  categoryCards.forEach((card) => {
    card.addEventListener("click", () => {
      const targetCat = card.dataset.filter;
      activeCategory = targetCat;
      filterBtns.forEach((b) => b.classList.toggle("active", b.dataset.category === targetCat));
      renderProducts();
      document.getElementById("catalogue").scrollIntoView({ behavior: "smooth" });
    });
  });

  searchToggle.addEventListener("click", () => {
    searchDrawer.classList.toggle("open");
    if (searchDrawer.classList.contains("open")) searchInput.focus();
  });

  searchClose.addEventListener("click", () => {
    searchDrawer.classList.remove("open");
    searchInput.value = "";
    searchQuery = "";
    renderProducts();
  });

  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value.trim();
    renderProducts();
  });

  mobileMenuBtn.addEventListener("click", () => {
    mainNav.classList.toggle("open");
  });

  document.getElementById("appointmentForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("custName").value.trim();
    const type = document.getElementById("visitType").value;
    const date = document.getElementById("visitDate").value;
    document.getElementById("appointmentFeedback").textContent = `Thank you, ${name}. Your ${type} on ${date} is confirmed with Lakshmi Narayan's showroom team.`;
    e.target.reset();
  });

  // Initialize App
  applyStoreSettings();
  updateAuthUI();
  updateCartUI();
});
