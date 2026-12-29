
let activeFilter = "All";
let searchTerm = "";
let catalogLoadError = false;
let lastFocusedElement = null;

const catalogCategories = [
  "Accessories",
  "Animal Sculptures",
  "Bird Sculptures",
  "Decor Pieces",
  "Craft Collections"
];

const photoPresentationOrder = [
  "ANTEB02", "ANELB01", "ANEBB01", "BIBFB23", "ANTDB32",
  "BIPBB01", "BIBFB01", "BSBWS01", "BITPS01", "BITBW01",
  "DPBWS01", "ANTREB01", "ANSHA01", "BG01", "ANSEB01",
  "ANSEB02", "BIPFB16", "BIPFB19", "BGPFB24", "ANPSA01",
  "ACKHB01", "AC01", "ACKCW02", "ACKCB02", "ACCHB01",
  "ACPCB01", "ACRCB01", "ACAWC01", "ACCMB01", "BITCP01",
  "BICPB01", "BISCB01", "BISCB02", "BICW01", "BGCFB01",
  "ANSDB33", "ANTEB01", "ANTDB01", "ANDPB22", "ANPDS01",
  "BITBS01", "BIFBB26", "BSSBS01", "BGSBG01", "BGBDG01",
  "BIFHC01", "DPHBF01", "ANMEC01", "BISWB01", "DPPCF01",
  "BIPHC01", "BIRPS01", "BISFC01", "BITBH01", "ANTWM01", "DPTRB01",
  "ANMST01"
];
const photoPresentationRank = new Map(photoPresentationOrder.map((id, index) => [id, index]));

const grid = document.querySelector("#productGrid");
const dialog = document.querySelector("#productDialog");
const dialogContent = document.querySelector("#dialogContent");

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[char]));
}

function customerDescription(item) {
  const description = String(item.description || "")
    .replace(/\s*Provisional draft:.*$/i, "")
    .trim();
  return /^(?:Product details and pricing are being verified\.?)$/i.test(description)
    ? ""
    : description;
}

function renderFilters() {
  const container = document.querySelector("#filterPills");
  container.innerHTML = ["All", ...catalogCategories].map(category =>
    `<button class="filter-pill${category === activeFilter ? " active" : ""}" type="button" data-filter="${escapeHtml(category)}" aria-pressed="${category === activeFilter}">${escapeHtml(category)}</button>`
  ).join("");
  container.querySelectorAll("[data-filter]").forEach(button => {
    button.addEventListener("click", () => setFilter(button.dataset.filter));
  });
}

function setFilter(filter) {
  activeFilter = filter;
  renderFilters();
  renderCards();
}

function visibleItems() {
  return catalogItems.filter(item => imagesFor(item).length > 0);
}

function filteredItems() {
  return visibleItems()
    .filter(item => {
      const inCategory = activeFilter === "All" || item.category === activeFilter;
      const haystack = `${item.name} ${item.id}`.toLowerCase();
      return inCategory && haystack.includes(searchTerm.toLowerCase());
    })
    .sort((a, b) => {
      return (photoPresentationRank.get(a.id) ?? Number.MAX_SAFE_INTEGER)
        - (photoPresentationRank.get(b.id) ?? Number.MAX_SAFE_INTEGER);
    });
}

function imageUrl(path) {
  if (/^(data:|https?:\/\/|\/|\.\.\/)/i.test(path)) return path;
  return `./${path}`;
}

function imagesFor(item) {
  if (item.overrideImages && item.overrideImages.length) return item.overrideImages;
  if (item.overrideImage) return [item.overrideImage];
  return item.images || [];
}

function specificationMarkup(item) {
  const specs = item.specifications || {};
  const rows = [
    ["Package weight", specs.packageWeight, specs.weightUnit],
    ["Package width", specs.packageWidth, specs.dimensionUnit],
    ["Package height", specs.packageHeight, specs.dimensionUnit],
    ["Package length", specs.packageLength, specs.dimensionUnit]
  ].filter(([, value]) => value);
  const markup = rows.map(([label, value, unit]) =>
    `<div class="spec-row"><span>${label}</span><strong>${escapeHtml(`${value} ${unit || ""}`.trim())}</strong></div>`
  ).join("");
  return markup;
}

function enquiryMailtoUrl(item, formData) {
  const subject = `Enquiry about ${item.name} (${item.id})`;
  const body = [
    `Product: ${item.name} (${item.id})`,
    "",
    `Name: ${formData.get("name")}`,
    `Email: ${formData.get("email")}`,
    `Phone: ${formData.get("phone") || "Not provided"}`,
    "",
    "Message:",
    formData.get("message")
  ].join("\n");
  const recipients = "gajapatcrafts@gmail.com,gpcrafts16@gmail.com";
  return `mailto:${recipients}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function renderCards() {
  const items = filteredItems();
  const resultCount = document.querySelector("#resultCount");
  resultCount.textContent = `${items.length} ${items.length === 1 ? "product" : "products"}${catalogLoadError ? " · Some optional catalog updates could not be loaded." : ""}`;
  if (items.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <p>No products match those filters.</p>
        <button class="reset-catalog" type="button">Reset search and filters</button>
      </div>
    `;
    grid.querySelector(".reset-catalog").addEventListener("click", () => {
      activeFilter = "All";
      searchTerm = "";
      document.querySelector("#catalogSearch").value = "";
      renderFilters();
      renderCards();
      document.querySelector("#catalogSearch").focus();
    });
    return;
  }
  grid.innerHTML = items.map(item => `
    <article class="product-card" data-id="${escapeHtml(item.id)}">
      <button class="product-image" type="button" data-open="${escapeHtml(item.id)}" aria-label="View details for ${escapeHtml(item.name)}">
        <img src="${escapeHtml(imageUrl(imagesFor(item)[0]))}" alt="${escapeHtml(item.name)}" loading="lazy">
        ${imagesFor(item).length > 1 ? `<span class="image-count">${imagesFor(item).length} views</span>` : ""}
      </button>
      <div class="product-info">
        <div class="product-meta">
          <span>${escapeHtml(item.category)}</span>
          <span>${escapeHtml(item.id)}</span>
        </div>
        <h3>${escapeHtml(item.name)}</h3>
        ${customerDescription(item) ? `<p class="product-description">${escapeHtml(customerDescription(item))}</p>` : ""}
        <div class="product-footer">
          <button class="details-button" type="button" data-open="${escapeHtml(item.id)}" aria-label="Discover ${escapeHtml(item.name)}">Discover piece <span aria-hidden="true">↗</span></button>
        </div>
      </div>
    </article>
  `).join("");

  grid.querySelectorAll("[data-open]").forEach(button => {
    button.addEventListener("click", () => openProduct(button.dataset.open, button));
  });
}

function openProduct(id, trigger) {
  const item = catalogItems.find(entry => entry.id === id);
  if (!item) return;
  const images = imagesFor(item);
  const resolvedImages = images.map(imageUrl);
  lastFocusedElement = trigger;
  dialogContent.innerHTML = `
    <div class="dialog-layout">
      <div class="dialog-gallery${images.length === 1 ? " dialog-gallery--single" : ""}">
        ${images.length > 1 ? `
          <div class="dialog-thumbs" role="group" aria-label="Product images">
            ${resolvedImages.map((image, index) => `
              <button class="dialog-thumb${index === 0 ? " active" : ""}" type="button" data-dialog-image="${escapeHtml(image)}" aria-label="Show ${escapeHtml(item.name)} image ${index + 1}" aria-pressed="${index === 0}">
                <img src="${escapeHtml(image)}" alt="">
              </button>
            `).join("")}
          </div>
        ` : ""}
        <img class="dialog-main-image" src="${escapeHtml(resolvedImages[0])}" alt="${escapeHtml(item.name)}">
      </div>
      <div class="dialog-details">
        <p class="eyebrow">${escapeHtml(item.category)} · ${escapeHtml(item.id)}</p>
        <h2 id="dialogTitle">${escapeHtml(item.name)}</h2>
        ${customerDescription(item) ? `<p class="full-description">${escapeHtml(customerDescription(item))}</p>` : ""}
        ${specificationMarkup(item)}
        <div class="spec-row dialog-craft-note"><span>Craft note</span><strong>Natural grain and finish will vary. Keep away from moisture; clean with a plain soft cloth and small amount of coconut oil.</strong></div>
        <form class="enquiry-form">
          <h3>Enquire about this piece</h3>
          <label for="enquiryName">Your name</label>
          <input id="enquiryName" name="name" type="text" autocomplete="name" required>
          <label for="enquiryEmail">Email address</label>
          <input id="enquiryEmail" name="email" type="email" autocomplete="email" required>
          <label for="enquiryPhone">Phone number <span>(optional)</span></label>
          <input id="enquiryPhone" name="phone" type="tel" autocomplete="tel">
          <label for="enquiryMessage">Your message</label>
          <textarea id="enquiryMessage" name="message" rows="3" required></textarea>
          <button class="enquiry-submit" type="submit">Send enquiry <span aria-hidden="true">↗</span></button>
          <p class="enquiry-note">This will open your email app with your enquiry addressed to our team.</p>
        </form>
      </div>
    </div>
  `;
  dialogContent.querySelectorAll("[data-dialog-image]").forEach(thumb => {
    thumb.addEventListener("click", () => {
      dialogContent.querySelectorAll("[data-dialog-image]").forEach(t => {
        t.classList.remove("active");
        t.setAttribute("aria-pressed", "false");
      });
      thumb.classList.add("active");
      thumb.setAttribute("aria-pressed", "true");
      dialogContent.querySelector(".dialog-main-image").src = thumb.dataset.dialogImage;
    });
  });
  dialogContent.querySelector(".enquiry-form").addEventListener("submit", event => {
    event.preventDefault();
    window.location.href = enquiryMailtoUrl(item, new FormData(event.currentTarget));
  });
  dialog.showModal();
  document.querySelector(".dialog-close").focus({ preventScroll: true });
}

document.querySelector("#catalogSearch").addEventListener("input", event => {
  searchTerm = event.target.value;
  renderCards();
});
document.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => {
  if (lastFocusedElement && lastFocusedElement.isConnected) {
    lastFocusedElement.focus({ preventScroll: true });
  }
  lastFocusedElement = null;
});

async function loadCatalogOverrides() {
  const response = await fetch("./content-overrides.json", { cache: "no-store" });
  if (!response.ok) {
    if (response.status === 404) return;
    throw new Error(`Catalog overrides could not be loaded (${response.status}).`);
  }
  const overrides = await response.json();
  if (!overrides || typeof overrides !== "object" || Array.isArray(overrides)) {
    throw new Error("Catalog overrides must be a JSON object.");
  }
  catalogItems.forEach(item => Object.assign(item, overrides[item.id] || {}));
}

loadCatalogOverrides()
  .catch(error => {
    console.error(error);
    catalogLoadError = true;
  })
  .finally(() => {
    renderFilters();
    renderCards();
  });
