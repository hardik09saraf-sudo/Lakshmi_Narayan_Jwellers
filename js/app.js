import {
  auth,
  db,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from "./firebase-config.js";

const OWNER_EMAIL = "lakshminarayan@gmail.com";

const TRACKING_STAGES = [
  "Order Placed & Confirmed",
  "BIS Hallmark & Quality Verified",
  "Packed & Sealed in Tamper-Proof Box",
  "Out for Delivery",
  "Delivered (OTP Verified)"
];

let products = [];
let storeSettings = { ...DEFAULT_STORE_SETTINGS };
let deliveryStaff = [];
let allOrders = [];
let currentUserProfile = null;
let cart = JSON.parse(localStorage.getItem("lnj_cart")) || [];

let activeCategory = "All";
let searchQuery = "";
let unsubscribeOrders = null;
let knownDeliveryOrderIds = new Set();
let isInitialDeliveryLoad = true;

// DOM References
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

const accountTriggerBtn = document.getElementById("accountTriggerBtn");
const accountLabel = document.getElementById("accountLabel");
const openOwnerDashboardBtn = document.getElementById("openOwnerDashboardBtn");
const openDeliveryDashboardBtn = document.getElementById("openDeliveryDashboardBtn");

const authModal = document.getElementById("authModal");
const authModalClose = document.getElementById("authModalClose");
const authTabs = document.querySelectorAll(".auth-tab");
const customerAuthForm = document.getElementById("customerAuthForm");
const ownerAuthForm = document.getElementById("ownerAuthForm");
const deliveryAuthForm = document.getElementById("deliveryAuthForm");
const loggedInProfileBox = document.getElementById("loggedInProfileBox");
const profileOpenOwnerBtn = document.getElementById("profileOpenOwnerBtn");
const profileOpenDeliveryBtn = document.getElementById("profileOpenDeliveryBtn");

const ownerDashboardModal = document.getElementById("ownerDashboardModal");
const dashboardClose = document.getElementById("dashboardClose");
const dashTabs = document.querySelectorAll(".dash-tab");
const productEditorForm = document.getElementById("productEditorForm");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const siteSettingsForm = document.getElementById("siteSettingsForm");
const addStaffForm = document.getElementById("addStaffForm");

const deliveryDashboardModal = document.getElementById("deliveryDashboardModal");
const deliveryDashboardClose = document.getElementById("deliveryDashboardClose");

const productModal = document.getElementById("productModal");
const modalClose = document.getElementById("modalClose");
const modalContent = document.getElementById("modalContent");

const checkoutModal = document.getElementById("checkoutModal");
const checkoutModalClose = document.getElementById("checkoutModalClose");
const checkoutSummaryBox = document.getElementById("checkoutSummaryBox");
const placeOrderForm = document.getElementById("placeOrderForm");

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

function playDeliveryAlertSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch (e) {
    // Audio plays once user interacts with the page
  }
}

function compressImageFile(fileInput, fallbackUrl) {
  return new Promise((resolve) => {
    if (!fileInput || !fileInput.files || !fileInput.files[0]) {
      resolve(fallbackUrl);
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxDim = 800;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(fileInput.files[0]);
  });
}

function initStoreListeners() {
  onSnapshot(doc(db, "settings", "store"), async (snap) => {
    if (snap.exists()) {
      storeSettings = { ...DEFAULT_STORE_SETTINGS, ...snap.data() };
    } else {
      try {
        await setDoc(doc(db, "settings", "store"), DEFAULT_STORE_SETTINGS);
      } catch (err) {
        console.log("Waiting for initial settings seed.");
      }
    }
    applyStoreSettings();
  });

  onSnapshot(collection(db, "products"), async (snapshot) => {
    if (snapshot.empty) {
      for (const item of DEFAULT_JEWELLERY_CATALOGUE) {
        try {
          const sku = item.sku || item.id;
          await setDoc(doc(db, "products", sku), { ...item, sku });
        } catch (err) {
          console.log("Seeding products...", err.message);
        }
      }
      return;
    }
    products = snapshot.docs.map((d) => ({ docId: d.id, ...d.data() }));
    renderProducts();
    if (currentUserProfile?.role === "owner") {
      renderDashboardProducts();
    }
  });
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

function renderProducts() {
  const isOwner = currentUserProfile?.role === "owner";
  const filtered = products.filter((item) => {
    const matchesCat = activeCategory === "All" || item.category === activeCategory;
    const matchesQuery =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQuery;
  });

  if (filtered.length === 0) {
    productGrid.innerHTML = `<p style="grid-column: 1/-1; text-align:center; color:#5E564E; padding: 32px 0;">No ornaments matched your filter.</p>`;
    return;
  }

  productGrid.innerHTML = filtered
    .map(
      (item) => `
    <article class="product-card">
      <div class="product-img-box" onclick="openProductModal('${item.docId}')">
        <span class="purity-pill">${item.purity}</span>
        ${
          isOwner
            ? `<button class="quick-edit-pill" onclick="event.stopPropagation(); openOwnerEditProduct('${item.docId}')">✎ Edit</button>`
            : ""
        }
        <img src="${item.image}" alt="${item.name}" loading="lazy" />
      </div>
      <div class="product-details">
        <span class="product-cat">${item.category} &bull; ${item.netWeightGm}g</span>
        <h3 class="product-title" onclick="openProductModal('${item.docId}')">${item.name}</h3>
        <p class="product-specs">${item.description}</p>
        <div class="product-price-row">
          <span class="price-tag">${formatINR(item.price)}</span>
          <div class="card-actions">
            <button class="btn-sm ghost" onclick="openProductModal('${item.docId}')">Breakup</button>
            <button class="btn-sm solid" onclick="addToCart('${item.docId}')">Add</button>
          </div>
        </div>
      </div>
    </article>
  `
    )
    .join("");
}

onAuthStateChanged(auth, async (firebaseUser) => {
  if (unsubscribeOrders) {
    unsubscribeOrders();
    unsubscribeOrders = null;
  }
  isInitialDeliveryLoad = true;
  knownDeliveryOrderIds.clear();

  if (!firebaseUser) {
    currentUserProfile = null;
    allOrders = [];
    updateAuthUI();
    return;
  }

  const emailLower = (firebaseUser.email || "").toLowerCase();

  if (emailLower === OWNER_EMAIL) {
    currentUserProfile = {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      name: "Lakshmi Narayan",
      role: "owner"
    };
    await setDoc(doc(db, "users", firebaseUser.uid), currentUserProfile, { merge: true });
  } else {
    const staffSnap = await getDoc(doc(db, "delivery_staff", emailLower));
    if (staffSnap.exists()) {
      const sData = staffSnap.data();
      currentUserProfile = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        name: sData.name,
        staffId: sData.staffId,
        phone: sData.phone,
        role: "delivery"
      };
      await setDoc(doc(db, "users", firebaseUser.uid), currentUserProfile, { merge: true });
    } else {
      const userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
      if (userDoc.exists()) {
        currentUserProfile = userDoc.data();
      } else {
        currentUserProfile = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          name: firebaseUser.displayName || firebaseUser.email.split("@")[0],
          role: "customer"
        };
        await setDoc(doc(db, "users", firebaseUser.uid), currentUserProfile);
      }
    }
  }

  updateAuthUI();
  subscribeToRoleOrders();
});

function updateAuthUI() {
  openOwnerDashboardBtn.classList.add("hidden");
  openDeliveryDashboardBtn.classList.add("hidden");

  if (!currentUserProfile) {
    accountLabel.textContent = "Login";
  } else if (currentUserProfile.role === "owner") {
    accountLabel.textContent = "Lakshmi Narayan (Owner)";
    openOwnerDashboardBtn.classList.remove("hidden");
    subscribeToStaffList();
  } else if (currentUserProfile.role === "delivery") {
    accountLabel.textContent = `${currentUserProfile.name} (${currentUserProfile.staffId})`;
    openDeliveryDashboardBtn.classList.remove("hidden");
  } else {
    accountLabel.textContent = `${currentUserProfile.name.split(" ")[0]} • Orders`;
  }
  renderProducts();
}

function subscribeToRoleOrders() {
  unsubscribeOrders = onSnapshot(collection(db, "orders"), (snapshot) => {
    const fetched = snapshot.docs.map((d) => ({ docId: d.id, ...d.data() }));
    fetched.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    if (currentUserProfile.role === "owner") {
      allOrders = fetched;
      renderAdminOrders();
    } else if (currentUserProfile.role === "delivery") {
      const myOrders = fetched.filter(
        (o) => o.assignedStaffId === currentUserProfile.staffId
      );

      if (!isInitialDeliveryLoad) {
        const newlyAssigned = myOrders.filter(
          (o) => !knownDeliveryOrderIds.has(o.docId) && (o.stageIndex || 0) < 4
        );
        if (newlyAssigned.length > 0) {
          playDeliveryAlertSound();
          showToast(
            `New Delivery Assigned: ${newlyAssigned[0].orderId} (${newlyAssigned[0].customerName})!`
          );
          if (!deliveryDashboardModal.classList.contains("open")) {
            openDeliveryDashboard();
          }
        }
      }

      knownDeliveryOrderIds = new Set(myOrders.map((o) => o.docId));
      isInitialDeliveryLoad = false;
      allOrders = myOrders;
      renderDeliveryDeskOrders();
    } else {
      allOrders = fetched.filter((o) => o.customerUid === currentUserProfile.uid);
      if (!loggedInProfileBox.classList.contains("hidden")) {
        renderCustomerFlipkartTracker();
      }
    }
  });
}

function subscribeToStaffList() {
  onSnapshot(collection(db, "delivery_staff"), (snapshot) => {
    deliveryStaff = snapshot.docs.map((d) => d.data());
    renderDeliveryStaffList();
    renderAdminOrders();
  });
}

function openAuthModal(defaultRole = "customer") {
  authModal.classList.add("open");
  document.getElementById("ownerLoginError").textContent = "";
  document.getElementById("deliveryLoginError").textContent = "";

  if (currentUserProfile) {
    document.querySelector(".auth-tabs").classList.add("hidden");
    customerAuthForm.classList.add("hidden");
    ownerAuthForm.classList.add("hidden");
    deliveryAuthForm.classList.add("hidden");
    loggedInProfileBox.classList.remove("hidden");
    profileOpenOwnerBtn.classList.add("hidden");
    profileOpenDeliveryBtn.classList.add("hidden");

    if (currentUserProfile.role === "customer") {
      document.getElementById("authTitle").textContent = "Your Orders & 5-Step Live Tracking";
      document.getElementById("profileGreeting").textContent = `Namaste, ${currentUserProfile.name}`;
      document.getElementById("profileRoleDesc").textContent = `Signed in as ${currentUserProfile.email}`;
      renderCustomerFlipkartTracker();
    } else if (currentUserProfile.role === "owner") {
      document.getElementById("authTitle").textContent = "Proprietor Account";
      document.getElementById("profileGreeting").textContent = "Namaste, Lakshmi Narayan";
      document.getElementById("profileRoleDesc").textContent =
        "Signed in as Store Owner with full cloud editing & delivery audit access.";
      profileOpenOwnerBtn.classList.remove("hidden");
      document.getElementById("customerOrdersSection").innerHTML = "";
    } else {
      document.getElementById("authTitle").textContent = "Delivery Executive Account";
      document.getElementById("profileGreeting").textContent = `Namaste, ${currentUserProfile.name}`;
      document.getElementById("profileRoleDesc").textContent =
        `Staff Badge: ${currentUserProfile.staffId} (${currentUserProfile.email})`;
      profileOpenDeliveryBtn.classList.remove("hidden");
      document.getElementById("customerOrdersSection").innerHTML = "";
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

  if (role === "owner") ownerAuthForm.classList.remove("hidden");
  else if (role === "delivery") deliveryAuthForm.classList.remove("hidden");
  else customerAuthForm.classList.remove("hidden");
}

authTabs.forEach((tab) => tab.addEventListener("click", () => switchAuthTab(tab.dataset.role)));
accountTriggerBtn.addEventListener("click", () => openAuthModal("customer"));
document.getElementById("footerOwnerLoginLink").addEventListener("click", (e) => {
  e.preventDefault();
  openAuthModal("owner");
});
document.getElementById("footerDeliveryLoginLink").addEventListener("click", (e) => {
  e.preventDefault();
  openAuthModal("delivery");
});
authModalClose.addEventListener("click", () => authModal.classList.remove("open"));

// Customer Login / Auto-Register
customerAuthForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("custLoginName").value.trim();
  const email = document.getElementById("custLoginEmail").value.trim();
  const pass = document.getElementById("custLoginPass").value;

  try {
    await signInWithEmailAndPassword(auth, email, pass);
    authModal.classList.remove("open");
    showToast("Signed in successfully!");
  } catch (err) {
    if (err.code === "auth/user-not-found" || err.code === "auth/invalid-credential") {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, pass);
        await setDoc(doc(db, "users", cred.user.uid), {
          uid: cred.user.uid,
          name: name || email.split("@")[0],
          email,
          role: "customer"
        });
        authModal.classList.remove("open");
        showToast(`Account created! Welcome, ${name || email}.`);
      } catch (regErr) {
        showToast(regErr.message);
      }
    } else {
      showToast(err.message);
    }
  }
});

// Owner Login
ownerAuthForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("ownerUsername").value.trim();
  const pass = document.getElementById("ownerPassword").value;
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    authModal.classList.remove("open");
    showToast("Welcome back, Lakshmi Narayan! Store Editor unlocked.");
    openOwnerDashboard();
  } catch (err) {
    document.getElementById("ownerLoginError").textContent =
      "Invalid Owner email or password. Use lakshminarayan@gmail.com and your Firebase password.";
  }
});

// Delivery Staff Login
deliveryAuthForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("deliveryStaffId").value.trim().toLowerCase();
  const pass = document.getElementById("deliveryStaffPin").value;
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    authModal.classList.remove("open");
    showToast("Signed in to Delivery Desk.");
    openDeliveryDashboard();
  } catch (err) {
    document.getElementById("deliveryLoginError").textContent =
      "Invalid Staff email or password.";
  }
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  await signOut(auth);
  authModal.classList.remove("open");
  showToast("Signed out.");
});

profileOpenOwnerBtn.addEventListener("click", () => {
  authModal.classList.remove("open");
  openOwnerDashboard();
});

profileOpenDeliveryBtn.addEventListener("click", () => {
  authModal.classList.remove("open");
  openDeliveryDashboard();
});

// 5-Step Flipkart-Style Tracker for Customers
function renderCustomerFlipkartTracker() {
  const container = document.getElementById("customerOrdersSection");
  if (allOrders.length === 0) {
    container.innerHTML = `<p style="font-size:0.86rem; color:#5E564E; text-align:center; padding:16px 0;">You have not placed any orders yet.</p>`;
    return;
  }

  container.innerHTML = allOrders
    .map((o) => {
      const currentIdx = typeof o.stageIndex === "number" ? o.stageIndex : 0;
      const historyMap = o.stageTimestamps || {};

      const stepsHtml = TRACKING_STAGES.map((stageLabel, idx) => {
        const isDone = idx <= currentIdx;
        const stepTime = historyMap[idx] || (idx === 0 ? o.date : "Pending");
        return `
          <div style="padding: 6px 0 6px 14px; border-left: 2.5px solid ${isDone ? "#1B7A43" : "#D6CFC5"}; margin-left: 6px;">
            <strong style="font-size:0.84rem; color:${isDone ? "#1E1B18" : "#5E564E"};">${isDone ? "✓" : "○"} ${stageLabel}</strong>
            <div style="font-size:0.75rem; color:#5E564E;">${stepTime}</div>
          </div>
        `;
      }).join("");

      return `
        <div class="mini-order-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong>${o.orderId} &bull; ${formatINR(o.total)}</strong>
            ${
              currentIdx === 4
                ? `<span style="color:#1B7A43; font-weight:700;">✓ Delivered</span>`
                : `<span class="otp-badge">Delivery OTP: ${o.deliveryOtp}</span>`
            }
          </div>
          <p style="margin-bottom:8px;">Items: ${o.items.map((i) => i.name).join(", ")}</p>
          ${stepsHtml}
        </div>
      `;
    })
    .join("");
}

// Owner Dashboard
function openOwnerDashboard() {
  if (currentUserProfile?.role !== "owner") {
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

// Scoped ONLY to ownerDashboardModal so it never hides deliveryDashboardModal's pane!
dashTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    dashTabs.forEach((t) => t.classList.remove("active"));
    ownerDashboardModal.querySelectorAll(".dash-pane").forEach((p) => p.classList.add("hidden"));
    tab.classList.add("active");
    document.getElementById(tab.dataset.tab).classList.remove("hidden");
  });
});

function renderDashboardProducts() {
  document.getElementById("dashProductList").innerHTML = products
    .map(
      (item) => `
    <div class="dash-prod-row">
      <img src="${item.image}" alt="${item.name}" />
      <div class="dash-prod-meta">
        <strong>${item.name}</strong>
        <span>${item.category} &bull; ${item.purity} &bull; ${item.netWeightGm}g &bull; <b>${formatINR(item.price)}</b></span>
      </div>
      <div class="dash-row-actions">
        <button type="button" class="btn-xs edit" onclick="startEditProduct('${item.docId}')">Edit</button>
        <button type="button" class="btn-xs del" onclick="deleteProduct('${item.docId}')">Delete</button>
      </div>
    </div>
  `
    )
    .join("");
}

window.openOwnerEditProduct = function (docId) {
  openOwnerDashboard();
  startEditProduct(docId);
};

window.startEditProduct = function (docId) {
  const item = products.find((p) => p.docId === docId);
  if (!item) return;
  document.getElementById("editorFormHeading").textContent = `Editing: ${item.name}`;
  document.getElementById("editProductId").value = item.docId;
  document.getElementById("prodName").value = item.name;
  document.getElementById("prodCategory").value = item.category;
  document.getElementById("prodPurity").value = item.purity;
  document.getElementById("prodWeight").value = item.netWeightGm;
  document.getElementById("prodPrice").value = item.price;
  document.getElementById("prodImageUrl").value = item.image;
  document.getElementById("prodDesc").value = item.description;
  document.getElementById("saveProductBtn").textContent = "Update in Cloud";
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
  const existingDocId = document.getElementById("editProductId").value;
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
  const image = await compressImageFile(fileInput, fallbackImg);
  const payload = { name, category, purity, netWeightGm, price, description, image };

  if (existingDocId) {
    await updateDoc(doc(db, "products", existingDocId), payload);
    showToast(`Updated "${name}" in Cloud Firestore!`);
  } else {
    const sku = "LNJ-" + Math.floor(100 + Math.random() * 900);
    await setDoc(doc(db, "products", sku), { sku, ...payload });
    showToast(`Added "${name}" to live cloud catalogue!`);
  }
  resetProductEditorForm();
});

window.deleteProduct = async function (docId) {
  await deleteDoc(doc(db, "products", docId));
  showToast("Item deleted from cloud catalogue.");
};

function renderDeliveryStaffList() {
  const container = document.getElementById("staffListContainer");
  if (!container) return;
  container.innerHTML = deliveryStaff
    .map(
      (s) => `
    <div class="dash-prod-row">
      <div class="dash-prod-meta">
        <strong>${s.name} (${s.staffId})</strong>
        <span>Email: ${s.email} &bull; Phone: ${s.phone}</span>
      </div>
      <button type="button" class="btn-xs del" onclick="removeDeliveryStaff('${s.email}')">Remove</button>
    </div>
  `
    )
    .join("");
}

addStaffForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("newStaffName").value.trim();
  const staffId = document.getElementById("newStaffId").value.trim().toUpperCase();
  const email = document.getElementById("newStaffPin").value.trim().toLowerCase();
  const phone = document.getElementById("newStaffPhone").value.trim();

  await setDoc(doc(db, "delivery_staff", email), { name, staffId, phone, email });
  addStaffForm.reset();
  showToast(`Authorized ${name} (${staffId}) for Delivery Desk!`);
});

window.removeDeliveryStaff = async function (email) {
  await deleteDoc(doc(db, "delivery_staff", email));
  showToast("Delivery staff removed.");
};

window.updateOrderStageOwner = async function (docId, newStageIdxStr) {
  const newStageIdx = parseInt(newStageIdxStr, 10);
  const order = allOrders.find((o) => o.docId === docId);
  if (!order) return;

  const updatedTimestamps = { ...(order.stageTimestamps || {}) };
  updatedTimestamps[newStageIdx] = getTimestamp();

  await updateDoc(doc(db, "orders", docId), {
    stageIndex: newStageIdx,
    status: TRACKING_STAGES[newStageIdx],
    stageTimestamps: updatedTimestamps
  });
  showToast(`Order ${order.orderId} updated to: ${TRACKING_STAGES[newStageIdx]}`);
};

window.assignDeliveryAgent = async function (docId, staffId) {
  const order = allOrders.find((o) => o.docId === docId);
  if (!order || !staffId) return;

  const agent = deliveryStaff.find((s) => s.staffId === staffId);
  const nextStage = Math.max(order.stageIndex || 0, 2);
  const updatedTimestamps = { ...(order.stageTimestamps || {}) };
  if (!updatedTimestamps[1]) updatedTimestamps[1] = getTimestamp();
  updatedTimestamps[2] = getTimestamp();

  await updateDoc(doc(db, "orders", docId), {
    assignedStaffId: agent.staffId,
    assignedStaffName: `${agent.name} (${agent.staffId})`,
    stageIndex: nextStage,
    status: TRACKING_STAGES[nextStage],
    stageTimestamps: updatedTimestamps
  });
  showToast(`Assigned ${order.orderId} to ${agent.name}.`);
};

function renderAdminOrders() {
  const list = document.getElementById("dashOrdersList");
  document.getElementById("dashOrderCount").textContent = allOrders.length;

  if (allOrders.length === 0) {
    list.innerHTML = `<p style="color:#5E564E;">No customer orders placed yet.</p>`;
    return;
  }

  list.innerHTML = allOrders
    .map((o) => {
      const currentIdx = typeof o.stageIndex === "number" ? o.stageIndex : 0;
      const isDelivered = currentIdx === 4;
      const stageOptions = TRACKING_STAGES.map(
        (label, idx) =>
          `<option value="${idx}" ${currentIdx === idx ? "selected" : ""}>Step ${idx + 1}: ${label}</option>`
      ).join("");
      const staffOptions = deliveryStaff
        .map(
          (s) =>
            `<option value="${s.staffId}" ${o.assignedStaffId === s.staffId ? "selected" : ""}>${s.name} (${s.staffId})</option>`
        )
        .join("");

      return `
      <div class="order-admin-card">
        <div>
          <strong>${o.orderId}</strong> &bull; Placed: ${o.date} &bull; <strong style="color:#5C1A24;">${formatINR(o.total)}</strong><br>
          <span>Customer: <b>${o.customerName}</b> (${o.phone})</span><br>
          <span>Address: ${o.address}</span><br>
          <span>Items: ${o.items.map((i) => i.name).join(", ")}</span>
          <div class="audit-log-box ${isDelivered ? "" : "pending"}">
            <strong>Stage:</strong> ${TRACKING_STAGES[currentIdx]}<br>
            ${
              isDelivered
                ? `<strong>Delivered By:</strong> ${o.deliveredBy} &bull; <strong>At:</strong> ${o.deliveredAt}`
                : `<strong>Assigned Agent:</strong> ${o.assignedStaffName || "Unassigned"} &bull; <strong>OTP:</strong> <code>${o.deliveryOtp}</code>`
            }
          </div>
        </div>
        <div class="delivery-action-box">
          <label>Update Tracking Stage:</label>
          <select onchange="updateOrderStageOwner('${o.docId}', this.value)">${stageOptions}</select>
          <label style="margin-top:8px;">Assign Delivery Staff:</label>
          <select onchange="assignDeliveryAgent('${o.docId}', this.value)">
            <option value="">-- Select Staff --</option>
            ${staffOptions}
          </select>
        </div>
      </div>
    `;
    })
    .join("");
}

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
  const heroImg = await compressImageFile(
    document.getElementById("setHeroFile"),
    document.getElementById("setHeroImg").value.trim()
  );
  const founderImg = await compressImageFile(
    document.getElementById("setFounderFile"),
    document.getElementById("setFounderImg").value.trim()
  );

  await setDoc(doc(db, "settings", "store"), {
    rate22k: parseInt(document.getElementById("setRate22k").value, 10),
    rate24k: parseInt(document.getElementById("setRate24k").value, 10),
    address: document.getElementById("setAddress").value.trim(),
    phone: document.getElementById("setPhone").value.trim(),
    heroTitle: document.getElementById("setHeroTitle").value.trim(),
    heroImg,
    founderImg,
    founderQuote: document.getElementById("setFounderQuote").value.trim()
  });
  showToast("Storefront & gold rates updated in Cloud Firestore!");
});

// Delivery Desk
function openDeliveryDashboard() {
  if (currentUserProfile?.role !== "delivery") {
    openAuthModal("delivery");
    return;
  }
  document.getElementById("deliveryDeskHeading").textContent =
    `Delivery Desk — ${currentUserProfile.name} (${currentUserProfile.staffId})`;
  const deskPane = deliveryDashboardModal.querySelector(".dash-pane");
  if (deskPane) deskPane.classList.remove("hidden");
  renderDeliveryDeskOrders();
  deliveryDashboardModal.classList.add("open");
}

openDeliveryDashboardBtn.addEventListener("click", openDeliveryDashboard);
deliveryDashboardClose.addEventListener("click", () => deliveryDashboardModal.classList.remove("open"));

window.markOutForDelivery = async function (docId) {
  const order = allOrders.find((o) => o.docId === docId);
  if (!order) return;

  const updatedTimestamps = { ...(order.stageTimestamps || {}) };
  if (!updatedTimestamps[1]) updatedTimestamps[1] = getTimestamp();
  if (!updatedTimestamps[2]) updatedTimestamps[2] = getTimestamp();
  updatedTimestamps[3] = getTimestamp();

  await updateDoc(doc(db, "orders", docId), {
    stageIndex: 3,
    status: TRACKING_STAGES[3],
    assignedStaffId: currentUserProfile.staffId,
    assignedStaffName: `${currentUserProfile.name} (${currentUserProfile.staffId})`,
    stageTimestamps: updatedTimestamps
  });
  showToast(`Order ${order.orderId} marked Out for Delivery!`);
};

window.confirmOtpDelivery = async function (docId) {
  const order = allOrders.find((o) => o.docId === docId);
  if (!order) return;

  const enteredOtp = document.getElementById(`otpInput_${docId}`).value.trim();
  if (enteredOtp !== String(order.deliveryOtp)) {
    showToast("Incorrect Customer Delivery OTP!");
    return;
  }

  const now = getTimestamp();
  const updatedTimestamps = { ...(order.stageTimestamps || {}) };
  updatedTimestamps[4] = now;

  await updateDoc(doc(db, "orders", docId), {
    stageIndex: 4,
    status: TRACKING_STAGES[4],
    deliveredBy: `${currentUserProfile.name} (${currentUserProfile.staffId})`,
    deliveredAt: now,
    stageTimestamps: updatedTimestamps
  });
  showToast(`OTP Verified! Order ${order.orderId} delivered at ${now}.`);
};

function renderDeliveryDeskOrders() {
  const container = document.getElementById("deliveryOrdersContainer");
  const statsBar = document.getElementById("deliveryStatsBar");
  const pendingCount = allOrders.filter((o) => (o.stageIndex || 0) < 4).length;
  const deliveredByMe = allOrders.filter(
    (o) => (o.stageIndex || 0) === 4 && o.deliveredBy && o.deliveredBy.includes(currentUserProfile.staffId)
  ).length;

  statsBar.innerHTML = `
    <div class="stat-tile"><strong>${allOrders.length}</strong><span>Issued Parcels</span></div>
    <div class="stat-tile"><strong>${pendingCount}</strong><span>Pending Handover</span></div>
    <div class="stat-tile"><strong>${deliveredByMe}</strong><span>Completed by You</span></div>
  `;

  if (allOrders.length === 0) {
    container.innerHTML = `<p style="color:#5E564E;">No deliveries assigned to you right now.</p>`;
    return;
  }

  container.innerHTML = allOrders
    .map((o) => {
      const currentIdx = typeof o.stageIndex === "number" ? o.stageIndex : 0;
      const isDelivered = currentIdx === 4;
      return `
      <div class="order-admin-card">
        <div>
          <strong>${o.orderId}</strong> &bull; Placed: ${o.date}<br>
          <span>Recipient: <b>${o.customerName}</b> (${o.phone})</span><br>
          <span>Address: <b>${o.address}</b></span><br>
          <span>Parcel: ${o.items.map((i) => i.name).join(", ")} (<b>${formatINR(o.total)}</b>)</span>
        </div>
        <div class="delivery-action-box">
          ${
            isDelivered
              ? `<div class="audit-log-box" style="margin-top:0;"><strong>✓ DELIVERED</strong><br>By: ${o.deliveredBy}<br>At: ${o.deliveredAt}</div>`
              : `
                <span style="font-size:0.8rem; font-weight:600; color:#5C1A24;">${TRACKING_STAGES[currentIdx]}</span>
                ${
                  currentIdx < 3
                    ? `<button type="button" class="btn btn-outline full-width" style="margin-top:8px; padding:8px;" onclick="markOutForDelivery('${o.docId}')">Mark Out for Delivery</button>`
                    : ""
                }
                <div style="margin-top:10px;">
                  <label>Customer 4-Digit Delivery OTP:</label>
                  <div class="otp-verify-row">
                    <input type="text" id="otpInput_${o.docId}" maxlength="4" placeholder="4-digit OTP" />
                    <button type="button" class="btn btn-primary" style="padding:7px 14px;" onclick="confirmOtpDelivery('${o.docId}')">Verify</button>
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

// Cart & Checkout
function saveCart() {
  localStorage.setItem("lnj_cart", JSON.stringify(cart));
  updateCartUI();
}

window.addToCart = function (docId) {
  const item = products.find((p) => p.docId === docId);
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
    cartItemsContainer.innerHTML = `<p style="color:#5E564E; text-align:center; margin-top:40px;">Your jewellery bag is empty.</p>`;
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

cartOpenBtn.addEventListener("click", () => {
  cartDrawer.classList.add("open");
  cartBackdrop.classList.add("open");
});
cartCloseBtn.addEventListener("click", () => {
  cartDrawer.classList.remove("open");
  cartBackdrop.classList.remove("open");
});
cartBackdrop.addEventListener("click", () => {
  cartDrawer.classList.remove("open");
  cartBackdrop.classList.remove("open");
});

checkoutBtn.addEventListener("click", () => {
  if (cart.length === 0) {
    showToast("Add at least one ornament first.");
    return;
  }
  cartDrawer.classList.remove("open");
  cartBackdrop.classList.remove("open");

  if (!currentUserProfile) {
    showToast("Please sign in as a customer to place your order.");
    openAuthModal("customer");
    return;
  }

  const total = cart.reduce((sum, item) => sum + item.price, 0);
  checkoutSummaryBox.innerHTML = `
    <strong>Items (${cart.length}):</strong> ${cart.map((i) => i.name).join(", ")}<br>
    <strong style="color:#5C1A24; font-size:1rem;">Total Payable (Incl. GST): ${formatINR(total)}</strong>
  `;
  document.getElementById("orderCustName").value = currentUserProfile.name || "";
  checkoutModal.classList.add("open");
});

checkoutModalClose.addEventListener("click", () => checkoutModal.classList.remove("open"));

placeOrderForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const total = cart.reduce((sum, item) => sum + item.price, 0);
  const deliveryOtp = Math.floor(1000 + Math.random() * 9000);
  const now = getTimestamp();

  const newOrder = {
    orderId: "ORD-" + Math.floor(10000 + Math.random() * 90000),
    createdAtMs: Date.now(),
    date: now,
    customerUid: currentUserProfile.uid,
    customerName: document.getElementById("orderCustName").value.trim(),
    customerEmail: currentUserProfile.email,
    phone: document.getElementById("orderCustPhone").value.trim(),
    address: document.getElementById("orderCustAddress").value.trim(),
    paymentMethod: document.getElementById("orderPaymentMethod").value,
    items: cart.map(({ name, price, purity, netWeightGm }) => ({ name, price, purity, netWeightGm })),
    total,
    deliveryOtp,
    stageIndex: 0,
    status: TRACKING_STAGES[0],
    stageTimestamps: { 0: now },
    assignedStaffId: "",
    assignedStaffName: "Pending Assignment",
    deliveredBy: null,
    deliveredAt: null
  };

  await addDoc(collection(db, "orders"), newOrder);
  cart = [];
  saveCart();
  checkoutModal.classList.remove("open");
  placeOrderForm.reset();
  showToast(`Order ${newOrder.orderId} placed! Delivery OTP: ${deliveryOtp}`);
  openAuthModal("customer");
});

window.openProductModal = function (docId) {
  const item = products.find((p) => p.docId === docId);
  if (!item) return;
  const preGst = Math.round(item.price / 1.03);
  const gst = item.price - preGst;
  const makingCharges = Math.round(preGst * 0.11);
  const goldAndStone = preGst - makingCharges;

  modalContent.innerHTML = `
    <div class="modal-grid">
      <img src="${item.image}" alt="${item.name}" />
      <div class="modal-info">
        <span class="section-kicker">${item.purity} &bull; SKU: ${item.sku || item.docId}</span>
        <h3>${item.name}</h3>
        <p style="font-size:0.9rem; color:#5E564E;">${item.description}</p>
        <table class="breakup-table">
          <tr><td>Net Metal Weight</td><td>${item.netWeightGm} gms</td></tr>
          <tr><td>Gold &amp; Stone Value</td><td>${formatINR(goldAndStone)}</td></tr>
          <tr><td>Making Charges</td><td>${formatINR(makingCharges)}</td></tr>
          <tr><td>GST (3%)</td><td>${formatINR(gst)}</td></tr>
          <tr class="total-row"><td><strong>Final Transparent Price</strong></td><td><strong>${formatINR(item.price)}</strong></td></tr>
        </table>
        <button class="btn btn-primary full-width" onclick="addToCart('${item.docId}'); closeProductModal();">Add to Jewellery Bag</button>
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
mobileMenuBtn.addEventListener("click", () => mainNav.classList.toggle("open"));

document.getElementById("appointmentForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("custName").value.trim();
  const type = document.getElementById("visitType").value;
  const date = document.getElementById("visitDate").value;
  document.getElementById("appointmentFeedback").textContent = `Thank you, ${name}. Your ${type} on ${date} is confirmed.`;
  e.target.reset();
});

initStoreListeners();
updateCartUI();