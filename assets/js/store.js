/* Bike & Butter — store: cart, cart drawer, side drawers, shop, product page, checkout.
   Products live in /assets/data/products.json. No dependencies. */
(function () {
  "use strict";

  var CART_KEY = "bnb_cart_v1";
  var DATA = null;
  var PLACEHOLDER = "/assets/img/products/placeholder.webp";
  var WA = "https://wa.me/6587222610?text=";

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(n) { return "S$" + Number(n).toLocaleString("en-SG", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function load() {
    if (DATA) return Promise.resolve(DATA);
    return fetch("/assets/data/products.json").then(function (r) { return r.json(); }).then(function (d) { DATA = d; return d; });
  }
  function find(id) { return DATA.products.filter(function (p) { return p.id === id; })[0]; }
  function imgTag(src, alt, cls, extra) {
    return '<img ' + (cls ? 'class="' + cls + '" ' : "") + 'src="' + esc(src) + '" alt="' + esc(alt || "") + '" ' + (extra || "") + ' onerror="this.onerror=null;this.src=\'' + PLACEHOLDER + '\'">';
  }
  function vprice(p, v) { return p.variants && p.variants.prices && p.variants.prices[v] != null ? p.variants.prices[v] : p.price; }
  function priceLabel(p) { return p.price == null ? "Enquire" : money(p.price); }
  function isPreorder(p) { return p.brand === "CosmicWorks"; }
  function enquireUrl(p, variant) {
    if (isPreorder(p)) {
      var msg = "Hi Bike & Butter, I'd like to pre-order the " + p.name + (variant ? ".\n" + p.variants.label + ": " + variant + "\nQuantity (pairs): " : ".\nQuantity (pairs): ") + "\nMy bike and cockpit: ";
      return WA + encodeURIComponent(msg);
    }
    var topic = p.brand === "8LIEN" ? "8LIEN" : p.brand === "RSTRI" ? "RSTRI" : p.brand === "EVR" ? "EVR" : "Parts";
    var prod = p.name + (variant ? " (" + variant + ")" : "");
    return "/contact/?type=" + encodeURIComponent(topic) + "&product=" + encodeURIComponent(prod);
  }

  /* ---------- cart ---------- */
  var cart = (function () { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch (e) { return []; } })();
  function save() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} updateBadge(); renderCart(); }
  function count() { return cart.reduce(function (n, i) { return n + i.qty; }, 0); }
  function subtotal() { return cart.reduce(function (s, i) { return s + i.qty * i.price; }, 0); }
  function shipping(sub) { var s = DATA ? DATA.shipping : { freeOver: 150, flat: 15 }; return !cart.length ? 0 : (sub >= s.freeOver ? 0 : s.flat); }
  function add(p, variant, qty) {
    var key = p.id + "|" + (variant || "");
    var line = cart.filter(function (i) { return i.key === key; })[0];
    if (line) line.qty += qty || 1;
    else cart.push({ key: key, id: p.id, name: p.name, variant: variant || "", price: p.price, unit: p.unit, img: (p.images && p.images[0]) || PLACEHOLDER, qty: qty || 1 });
    save();
    if (window.gtag) gtag("event", "add_to_cart", { currency: "SGD", value: p.price, items: [{ item_id: p.id, item_name: p.name }] });
  }
  function setQty(key, q) {
    cart = cart.map(function (i) { if (i.key === key) i.qty = q; return i; }).filter(function (i) { return i.qty > 0; });
    save();
  }
  function updateBadge() {
    var n = count();
    $$("[data-cart-count]").forEach(function (el) { el.textContent = n; el.hidden = !n; });
  }

  /* ---------- cart drawer ---------- */
  var drawer, scrim;
  function buildCartDrawer() {
    if ($("#cart-drawer")) return;
    drawer = document.createElement("aside");
    drawer.id = "cart-drawer"; drawer.className = "cart-drawer"; drawer.hidden = true;
    drawer.setAttribute("aria-label", "Your bag");
    drawer.innerHTML = '<div class="cart-body" data-cart-body></div>';
    document.body.appendChild(drawer);
    scrim = document.createElement("div"); scrim.className = "scrim"; scrim.hidden = true; document.body.appendChild(scrim);
    scrim.addEventListener("click", closeAll);
    drawer.addEventListener("click", function (e) {
      var b = e.target.closest("[data-qty]");
      if (b) { var i = cart.filter(function (x) { return x.key === b.dataset.key; })[0]; if (i) setQty(i.key, i.qty + Number(b.dataset.qty)); return; }
      var r = e.target.closest("[data-remove]"); if (r) { setQty(r.dataset.remove, 0); return; }
      var a = e.target.closest("[data-acc]"); if (a) { var panel = a.nextElementSibling; var open = panel.hidden; panel.hidden = !open; a.querySelector(".plus").textContent = open ? "−" : "+"; return; }
      var c = e.target.closest("[data-cart-close]"); if (c) closeAll();
    });
  }
  function renderCart() {
    var body = $("[data-cart-body]"); if (!body || !DATA) return;
    if (!cart.length) {
      body.innerHTML = '<p class="cart-empty label">Your bag is empty</p><a class="btn btn-light cart-cta" href="/shop/" data-cart-close>Shop all</a>';
      return;
    }
    var sub = subtotal(), ship = shipping(sub), s = DATA.shipping;
    var left = Math.max(0, s.freeOver - sub);
    var rows = cart.map(function (i) {
      return '<div class="cart-line">' + imgTag(i.img, i.name, "cart-thumb", 'width="66" height="82"') +
        '<div class="cart-info"><div class="cart-row"><a class="label" href="/shop/product/?id=' + esc(i.id) + '">' + esc(i.name) + '</a><span class="label">' + money(i.price) + '</span></div>' +
        (i.variant ? '<div class="cart-var">' + esc(i.variant) + '</div>' : "") +
        '<div class="cart-row cart-ctl"><span class="qty"><button type="button" data-qty="-1" data-key="' + esc(i.key) + '" aria-label="Decrease">−</button><span>' + i.qty + '</span><button type="button" data-qty="1" data-key="' + esc(i.key) + '" aria-label="Increase">+</button></span>' +
        '<button type="button" class="x-btn" data-remove="' + esc(i.key) + '" aria-label="Remove ' + esc(i.name) + '">×</button></div></div></div>';
    }).join("");
    var related = DATA.products.filter(function (p) { return !cart.some(function (i) { return i.id === p.id; }); }).slice(0, 3).map(function (p) {
      return '<a class="mini-prod" href="/shop/product/?id=' + esc(p.id) + '">' + imgTag(p.images[0], p.name, "", 'width="52" height="65" loading="lazy"') + '<span><span class="label">' + esc(p.name) + '</span><small>' + priceLabel(p) + '</small></span></a>';
    }).join("");
    body.innerHTML = rows +
      '<p class="ship-note">' + (left > 0 ? "Add " + money(left) + " more for free delivery" : "You've got free delivery") + '</p>' +
      '<dl class="totals"><div><dt class="label">Subtotal</dt><dd class="label">' + money(sub) + '</dd></div><div><dt class="label">Shipping</dt><dd class="label">' + (ship ? money(ship) : "Free") + '</dd></div><div><dt class="label">Total</dt><dd class="label">' + money(sub + ship) + '</dd></div></dl>' +
      '<a class="btn btn-dark cart-cta" href="/checkout/">Go to checkout</a>' +
      '<button type="button" class="acc" data-acc><span class="label">Compatible with your order</span><span class="plus">+</span></button><div class="acc-panel" hidden>' + related + '</div>' +
      '<button type="button" class="acc" data-acc><span class="label">Payment, delivery &amp; returns</span><span class="plus">+</span></button><div class="acc-panel" hidden>' + policyHtml() + '</div>';
  }
  function policyHtml(p) {
    var s = DATA.shipping;
    if (p && isPreorder(p)) return '<p><strong class="label">Pre-order</strong><br>These are ordered on request. Message us on WhatsApp and our mechanic checks the fit and confirms price, availability, estimated arrival and delivery before you pay anything. Items usually arrive 2 to 4 weeks after your order is confirmed.</p>' +
      '<p><strong class="label">Payment</strong><br>Full payment by PayNow, only after your pre-order is confirmed.</p>' +
      '<p><strong class="label">Cancellation</strong><br>Free until we place your order with CosmicWorks. After that it cannot be cancelled. If we cannot supply it, or the delay is longer than you can accept, you get a full refund.</p>' +
      '<p><strong class="label">Returns and faults</strong><br>No returns for change of mind. Tell us about a fault or wrong item within 7 days of collection or delivery. For manufacturing defects, we make the claim with CosmicWorks for you.</p>' +
      '<p><strong class="label">Shipping</strong><br>Prices are for a pair. In Singapore we can arrange delivery or collection. Outside Singapore, we quote shipping at cost on WhatsApp, and you pay any import taxes on arrival.</p>' +
      '<p><strong class="label">Installation</strong><br>We can fit these at our Jurong West workshop, by appointment. Quoted on WhatsApp. See our <a href="/terms/">terms</a>.</p>';
    return '<p><strong class="label">Payment</strong><br>We accept PayNow and bank transfer. Payment details are on your quotation once your order is confirmed.</p>' +
      '<p><strong class="label">Delivery</strong><br>Singapore only. Orders of ' + money(s.freeOver) + ' or more ship free, and orders under ' + money(s.freeOver) + ' pay a flat ' + money(s.flat) + '. Collection from our workshop is free, by appointment. Items we order in typically take 2 to 4 weeks from payment. Questions? WhatsApp +65 8722 2610, Mon&ndash;Fri 9am&ndash;6pm.</p>' +
      '<p><strong class="label">Returns</strong><br>We don&rsquo;t accept returns for change of mind. If anything is wrong, tell us on WhatsApp within 7 days of delivery and we&rsquo;ll find a solution. Manufacturer warranty applies where available. See our <a href="/terms/">terms</a>.</p>';
  }
  function openCart() {
    buildCartDrawer(); closeSide(); renderCart();
    drawer.hidden = false; scrim.hidden = false;
    var bag = $("[data-cart-open]"); if (bag) bag.classList.add("is-open");
    document.body.classList.add("drawer-open");
  }
  function closeAll() {
    if (drawer) drawer.hidden = true;
    if (scrim) scrim.hidden = true;
    var bag = $("[data-cart-open]"); if (bag) bag.classList.remove("is-open");
    closeSide();
    document.body.classList.remove("drawer-open");
  }

  /* ---------- side drawer (right panel) ---------- */
  var side;
  function openSide(title, html) {
    buildCartDrawer();
    if (!side) {
      side = document.createElement("aside"); side.className = "side-drawer"; side.hidden = true;
      side.innerHTML = '<div class="side-head"><span class="label" data-side-title></span><button type="button" class="x-btn" data-side-close aria-label="Close">×</button></div><div class="side-body" data-side-body></div>';
      document.body.appendChild(side);
      side.addEventListener("click", function (e) { if (e.target.closest("[data-side-close]")) closeAll(); });
    }
    $("[data-side-title]", side).textContent = title;
    $("[data-side-body]", side).innerHTML = html;
    if (drawer) drawer.hidden = true;
    side.hidden = false; scrim.hidden = false; document.body.classList.add("drawer-open");
  }
  function closeSide() { if (side) side.hidden = true; }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(); });
  document.addEventListener("click", function (e) {
    var o = e.target.closest("[data-cart-open]"); if (o) { e.preventDefault(); (drawer && !drawer.hidden) ? closeAll() : load().then(openCart); }
  });

  /* ---------- shop (collection) ---------- */
  var CATS = {
    all: { label: "Parts & more", text: "Groupsets, drivetrain, tyres, brakes, saddles and nutrition. Message us to confirm availability and we will order what you need.", img: "/assets/img/home/s-cockpit.webp" },
    wheels: { label: "Wheelsets", text: "UCI-certified carbon-spoke wheelsets from 8LIEN for road and triathlon, with Shimano, SRAM XDR and Campagnolo N3W freehub options.", img: "/assets/img/home/banner-wheels.webp" },
    cockpit: { label: "Cockpit parts", text: "CNC-machined baseplates and adaptors from RSTRI, plus aero bars, adapters and bar tape for road and triathlon bikes.", img: "/assets/img/home/s-cockpit.webp" },
    groupsets: { label: "Groupsets", text: "Shimano Dura-Ace, Ultegra and 105 groupsets, mechanical and Di2.", img: "/assets/img/home/banner-wheels.webp" },
    drivetrain: { label: "Drivetrain", text: "Chains, cassettes and cranksets from Shimano and Elilee.", img: "/assets/img/home/banner-wheels.webp" },
    tyres: { label: "Tyres & tubes", text: "Road and tubeless tyres, TPU inner tubes and valve kits from Continental, Michelin, Vittoria, Schwalbe and more.", img: "/assets/img/home/banner-wheels.webp" },
    brakes: { label: "Brakes", text: "Disc brake pads, centre-lock rotors and cleaner.", img: "/assets/img/home/banner-wheels.webp" },
    saddles: { label: "Saddles", text: "Lightweight carbon-fibre saddles.", img: "/assets/img/home/banner-wheels.webp" },
    nutrition: { label: "Nutrition", text: "Energy gels, carbohydrate gummies and oat bars.", img: "/assets/img/home/banner-wheels.webp" },
    accessories: { label: "Accessories", text: "Bottle cages, batteries and small parts.", img: "/assets/img/home/banner-wheels.webp" }
  };
  function fromPrice(p) {
    var v = p.variants && p.variants.prices ? Object.keys(p.variants.prices).map(function (k) { return p.variants.prices[k]; }) : [];
    if (v.length && Math.min.apply(null, v) !== Math.max.apply(null, v)) return "From " + money(Math.min.apply(null, v));
    return p.price == null ? "Enquire" : money(p.price);
  }
  function cardHtml(p) {
    return '<a class="card' + (isPreorder(p) ? " card-cw" : "") + '" href="/shop/product/?id=' + esc(p.id) + '"><div class="card-img">' + (p.badge ? '<span class="tag">' + esc(p.badge) + '</span>' : "") + imgTag(p.images[0], p.name, "", 'width="800" height="1000" loading="lazy"') + '</div>' +
      '<div class="card-info"><div class="row"><span class="label">' + esc(p.name) + '</span><span class="label">' + fromPrice(p) + '</span></div><div class="cat">' + esc(p.category) + '</div></div></a>';
  }
  function initShop() {
    var grid = $("[data-grid]"); if (!grid) return;
    var params = new URLSearchParams(location.search);
    var state = { cat: params.get("cat") || "all", brand: "all", sort: "featured" };
    var PART_CATS = ["groupsets", "drivetrain", "tyres", "brakes", "saddles", "nutrition", "accessories"];
    var inScope = function (p) { return p.brand !== "8LIEN" && p.brand !== "RSTRI" && p.brand !== "CosmicWorks"; };
        function apply() {
      var c = CATS[state.cat] || CATS.all;
      $("[data-hero-label]").textContent = c.label; $("[data-hero-text]").textContent = c.text;
      var hi = $("[data-hero-img]"); if (hi.getAttribute("src") !== c.img) hi.src = c.img;
      var list = DATA.products.filter(function (p) { return inScope(p) && (state.cat === "all" || p.cat === state.cat) && (state.brand === "all" || p.brand === state.brand); });
      if (state.sort === "low") list.sort(function (a, b) { return (a.price == null) - (b.price == null) || a.price - b.price; });
      if (state.sort === "high") list.sort(function (a, b) { return (a.price == null) - (b.price == null) || b.price - a.price; });
      grid.innerHTML = list.map(cardHtml).join("");
      $("[data-count]").textContent = list.length + " products";
    }
    function refine() {
      var cats = ["all"].concat(PART_CATS).map(function (k) { return '<label class="opt"><input type="radio" name="cat" value="' + k + '"' + (state.cat === k ? " checked" : "") + '><span>' + CATS[k].label + '</span></label>'; }).join("");
      var brands = ["all"].concat(DATA.products.filter(inScope).map(function (x) { return x.brand; }).filter(function (b, i, a) { return a.indexOf(b) === i; }).sort()).map(function (b) { return '<label class="opt"><input type="radio" name="brand" value="' + b + '"' + (state.brand === b ? " checked" : "") + '><span>' + (b === "all" ? "All brands" : b) + '</span></label>'; }).join("");
      var sorts = [["featured", "Featured"], ["low", "Price: low to high"], ["high", "Price: high to low"]].map(function (s) { return '<label class="opt"><input type="radio" name="sort" value="' + s[0] + '"' + (state.sort === s[0] ? " checked" : "") + '><span>' + s[1] + '</span></label>'; }).join("");
      openSide("Refine", '<div class="refine"><h3 class="label">Category</h3>' + cats + '<h3 class="label">Brand</h3>' + brands + '<h3 class="label">Sort</h3>' + sorts + '<button type="button" class="btn btn-dark" data-side-close>Show results</button></div>');
      $$(".refine input").forEach(function (i) { i.addEventListener("change", function () { state[i.name] = i.value; apply(); }); });
    }
    apply();
    $("[data-refine]").addEventListener("click", refine);
  }

  function initBrandGrids() {
    $$("[data-brand-grid]").forEach(function (g) {
      var items = g.dataset.brandGrid.split(",").map(function (id) { return find(id.trim()); }).filter(Boolean);
      var extra = $("template", g);
      g.classList.add("n" + items.length); g.innerHTML = items.map(cardHtml).join("") + (extra ? extra.innerHTML : "");
    });
  }

  /* ---------- product page ---------- */
  function initProduct() {
    var root = $("[data-product]"); if (!root) return;
    var id = new URLSearchParams(location.search).get("id");
    var p = find(id);
    if (!p) { root.innerHTML = '<div class="notfound"><p class="label">Product not found</p><a class="btn btn-light" href="/shop/">Back to shop</a></div>'; return; }
    document.title = p.name + " — Bike & Butter";
    var tail = isPreorder(p) ? " Pre-order in Singapore from Bike & Butter." : " Available in Singapore from Bike & Butter.";
    var meta = $('meta[name="description"]'); if (meta) meta.content = p.summary + tail;
    var canon = $('link[rel="canonical"]'); if (canon) canon.href = "https://bikeandbutter.com/shop/product/?id=" + p.id;
    (function seo() {
      var url = "https://bikeandbutter.com/shop/product/?id=" + encodeURIComponent(p.id);
      var desc = p.summary + tail;
      var im = p.images && p.images[0] ? (/^https?:/.test(p.images[0]) ? p.images[0] : "https://bikeandbutter.com" + p.images[0]) : "";
      [['meta[property="og:title"]', document.title], ['meta[property="og:description"]', desc], ['meta[property="og:url"]', url], ['meta[property="og:image"]', im]].forEach(function (m) {
        var el = $(m[0]); if (el && m[1]) el.setAttribute("content", m[1]);
      });
      var prices = p.variants && p.variants.prices ? Object.keys(p.variants.prices).map(function (k) { return p.variants.prices[k]; }) : [];
      if (p.price != null) prices.push(p.price);
      var ld = { "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.summary, url: url, category: p.category };
      if (p.brand) ld.brand = { "@type": "Brand", name: p.brand };
      if (p.images && p.images.length) ld.image = p.images.map(function (s) { return /^https?:/.test(s) ? s : "https://bikeandbutter.com" + s; });
      if (prices.length) ld.offers = { "@type": "Offer", url: url, priceCurrency: "SGD", price: String(Math.min.apply(null, prices)), seller: { "@type": "Organization", name: "Bike & Butter" } };
      if (ld.offers) {
        ld.offers.availability = "https://schema.org/" + (isPreorder(p) ? "PreOrder" : "BackOrder");
        ld.offers.hasMerchantReturnPolicy = { "@type": "MerchantReturnPolicy", applicableCountry: "SG", returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted" };
        ld.offers.shippingDetails = { "@type": "OfferShippingDetails",
          shippingRate: { "@type": "MonetaryAmount", value: Math.min.apply(null, prices) >= DATA.shipping.freeOver ? 0 : DATA.shipping.flat, currency: "SGD" },
          shippingDestination: { "@type": "DefinedRegion", addressCountry: "SG" } };
      }
      var tag = document.createElement("script"); tag.type = "application/ld+json"; tag.textContent = JSON.stringify(ld); document.head.appendChild(tag);
    })();
    var variant = p.variants ? p.variants.options[0] : "";
    var imgs = p.images.slice();
    var thumbs = imgs.map(function (s, i) { return '<button type="button" class="pthumb' + (i === 0 ? " is-on" : "") + '" data-thumb="' + i + '" aria-label="Image ' + (i + 1) + '">' + imgTag(s, "", "", 'width="40" height="50"') + '</button>'; }).join("");
    var gallery = imgs.map(function (s, i) { return '<figure class="pfig' + (i === 0 ? " pfig-main" : "") + '" id="pimg-' + i + '">' + imgTag(s, p.name + " — image " + (i + 1), "", (i === 0 ? 'fetchpriority="high"' : 'loading="lazy"')) + '</figure>'; }).join("");
    var variants = p.variants ? '<div class="pvariants"><h2 class="label label-muted">' + esc(p.variants.label) + '</h2>' + p.variants.options.map(function (o, i) { return '<label class="vrow"><input type="radio" name="variant" value="' + esc(o) + '"' + (i === 0 ? " checked" : "") + '><span class="dot"></span><span>' + esc(o) + '</span><span class="label">' + (p.price != null ? money(p.price) : "") + '</span></label>'; }).join("") + '</div>' : "";
    root.innerHTML =
      '<div class="pgrid' + (isPreorder(p) ? " pgrid-cw" : "") + '"><div class="pgallery' + (imgs.length > 1 ? " pslider" : " pgallery-one") + '" data-slider>' + (imgs.length > 1 ? '<div class="pstage">' + gallery + '<button type="button" class="parrow parrow-prev" data-slide="-1" aria-label="Previous image">&#8249;</button><button type="button" class="parrow parrow-next" data-slide="1" aria-label="Next image">&#8250;</button><span class="pcount label" data-pcount>1 / ' + imgs.length + '</span></div><div class="pthumbs">' + thumbs + '</div>' : gallery) + (p.badge ? '<span class="tag tag-dark">' + esc(p.badge) + '</span>' : "") + '</div>' +
      '<div class="pinfo"><div class="pinfo-in"><p class="label label-muted">' + esc(p.category) + '</p>' +
      '<div class="prow"><h1 class="pname">' + esc(p.name) + '</h1><p class="pprice" data-pprice>' + (p.price != null ? money(vprice(p, variant)) + (p.unit ? '<small> / ' + esc(p.unit) + '</small>' : "") : "Enquire") + '</p></div>' +
      '<p class="psum">' + esc(p.summary) + '</p>' + variants +
      (p.purchasable ? '<button type="button" class="btn btn-dark btn-wide" data-add>Add to bag <span data-add-price>' + money(p.price) + '</span></button>' : isPreorder(p) ? '<a class="btn btn-dark btn-wide" data-enquire target="_blank" rel="noopener" href="' + esc(enquireUrl(p, variant)) + '">Pre-order on WhatsApp</a>' : '<a class="btn btn-dark btn-wide" data-enquire href="' + enquireUrl(p) + '">Enquire about this</a>') +
      '<div class="pbox"><p class="label"><span class="live"></span>' + (isPreorder(p) ? "Pre-order only, usually 2 to 4 weeks. Fit and timing are confirmed on WhatsApp before payment" : p.brand === "RSTRI" ? "Made to order after your enquiry. Free delivery over S$" + DATA.shipping.freeOver : p.brand === "8LIEN" ? "Available through Bike & Butter. Free delivery over S$" + DATA.shipping.freeOver : "Message us to confirm availability. Free delivery over S$" + DATA.shipping.freeOver) + ' <button type="button" class="ul" data-open="pay">Read more</button></p>' +
      '<p class="label">' + (isPreorder(p) ? "Installation" : "Test rides and fitting") + ' at our Jurong West workshop <a class="ul" href="/#visit">Read more</a></p></div>' +
      (p.benefits.length ? '<h2 class="label label-muted lbl">Benefits</h2><ul class="bullets">' + p.benefits.map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") + '</ul>' : "") +
      (p.included.length ? '<h2 class="label label-muted lbl">What\'s included</h2><ul class="bullets">' + p.included.map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") + '</ul>' : "") +
      '<div class="paccs">' + [["desc", "Description"], ["tech", "Technical info"], ["inc", "What's included"], ["pay", "Payment, delivery & returns"]].filter(function (a) { return a[0] === "pay" || (a[0] === "desc" && p.description.length) || (a[0] === "tech" && p.tech.length) || (a[0] === "inc" && p.included.length); }).map(function (a) { return '<button type="button" class="pacc" data-open="' + a[0] + '"><span class="plus">+</span><span class="label">' + a[1].replace("&", "&amp;") + '</span></button>'; }).join("") + '</div>' +
      '</div></div></div>';
    /* sticky mini bar */
    var mini = document.createElement("div"); mini.className = "minibar"; mini.hidden = true;
    mini.innerHTML = imgTag(imgs[0], "", "", 'width="26" height="32"') + '<span class="label mb-name">' + esc(p.name) + '</span><span class="label">' + priceLabel(p) + '</span><button type="button" class="mb-add" aria-label="' + (p.purchasable ? "Add to bag" : "Enquire") + '">+</button>';
    document.body.appendChild(mini);
    var btn = $("[data-add]") || $("[data-enquire]");
    if (btn && "IntersectionObserver" in window) new IntersectionObserver(function (en) { mini.hidden = en[0].isIntersecting || en[0].boundingClientRect.top > 0; }).observe(btn);
    function doAdd() { if (p.purchasable) { add(p, variant, 1); openCart(); } else location.href = enquireUrl(p, variant); }
    $(".mb-add", mini).addEventListener("click", doAdd);
    var addBtn = $("[data-add]"); if (addBtn) addBtn.addEventListener("click", doAdd);
    $$("input[name=variant]", root).forEach(function (r) { r.addEventListener("change", function () { variant = r.value; var pp = $("[data-pprice]"); if (pp && p.price != null) pp.firstChild.textContent = money(vprice(p, variant)); var ap = $("[data-add-price]"); if (ap) ap.textContent = money(vprice(p, variant)); var en = $("[data-enquire]"); if (en) en.href = enquireUrl(p, variant); }); });
    (function () {
      var g = $("[data-slider]", root); if (!g || !g.classList.contains("pslider")) return;
      var figs = $$(".pfig", g), th = $$("[data-thumb]", g), cnt = $("[data-pcount]", g), cur = 0, n = figs.length;
      function show(i) { cur = (i + n) % n; figs.forEach(function (f, k) { f.classList.toggle("is-on", k === cur); }); th.forEach(function (t, k) { t.classList.toggle("is-on", k === cur); }); if (cnt) cnt.textContent = (cur + 1) + " / " + n; var t = th[cur]; if (t && t.parentNode.scrollTo) { try { t.parentNode.scrollTo({ left: t.offsetLeft - 40, behavior: "smooth" }); } catch (e) {} } }
      $$("[data-slide]", g).forEach(function (b) { b.addEventListener("click", function () { show(cur + parseInt(b.dataset.slide, 10)); }); });
      th.forEach(function (t, k) { t.addEventListener("click", function () { show(k); }); });
      g.addEventListener("keydown", function (e) { if (e.key === "ArrowLeft") show(cur - 1); else if (e.key === "ArrowRight") show(cur + 1); });
      var x0 = null; g.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      g.addEventListener("touchend", function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1)); });
      g.setAttribute("tabindex", "0"); show(0);
    })();
    var sections = {
      desc: ["Description", p.description.map(function (d) { return '<h3 class="label">' + esc(d.h) + '</h3><p>' + esc(d.p) + '</p>'; }).join("")],
      tech: ["Technical info", '<dl class="spec">' + p.tech.map(function (t) { return '<div><dt class="label">' + esc(t[0]) + '</dt><dd>' + esc(t[1]) + '</dd></div>'; }).join("") + '</dl>'],
      inc: ["What's included", '<ul class="bullets">' + p.included.map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") + "</ul>"],
      pay: ["Payment, delivery & returns", policyHtml(p)]
    };
    root.addEventListener("click", function (e) { var o = e.target.closest("[data-open]"); if (o) { var s = sections[o.dataset.open]; openSide(s[0], s[1]); } });
    /* more products */
    var more = DATA.products.filter(function (x) { return x.id !== p.id; }).sort(function (a, b) { return (b.cat === p.cat) - (a.cat === p.cat); }).slice(0, 3);
    var mp = $("[data-more]"); if (mp) mp.innerHTML = more.map(cardHtml).join("");
    if (window.gtag) gtag("event", "view_item", { items: [{ item_id: p.id, item_name: p.name }] });
  }


  /* ---------- RSTRI finder ---------- */
  function initFinder() {
    var root = $("[data-rf]"); if (!root) return;
    var items = DATA.products.filter(function (p) { return p.brand === "RSTRI"; });
    var state = { bike: "", type: "", q: "" };
    var bikes = items.filter(function (p) { return p.kind !== "saddle" && p.bike !== "Universal"; }).map(function (p) { return p.bike; });
    var saddles = items.filter(function (p) { return p.kind === "saddle"; }).map(function (p) { return p.bike; });
    var uniq = function (a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }).sort(); };
    var types = uniq(items.map(function (p) { return p.ptype; }));
    $("[data-rf-bike]").innerHTML = '<option value="">All bikes</option><optgroup label="Frames">' + uniq(bikes).map(function (b) { return '<option>' + esc(b) + '</option>'; }).join("") + '</optgroup><optgroup label="Saddles (BTS mounts)">' + uniq(saddles).map(function (b) { return '<option>' + esc(b) + '</option>'; }).join("") + '</optgroup>';
    $("[data-rf-type]").innerHTML = '<button type="button" data-t="" class="on">All parts</button>' + types.map(function (t) { return '<button type="button" data-t="' + esc(t) + '">' + esc(t) + '</button>'; }).join("");
    var grid = $("[data-rf-grid]"), count = $("[data-rf-count]"), empty = $("[data-rf-empty]");
    function card(p) {
      var img = p.images && p.images[0];
      return '<a class="card' + (isPreorder(p) ? " card-cw" : "") + '" href="/shop/product/?id=' + esc(p.id) + '"><div class="card-img">' + imgTag(img, p.name, "", 'width="800" height="800" loading="lazy"') + '</div><div class="card-info"><div class="row"><span class="label">' + esc(p.ptype + " — " + p.bike) + '</span><span class="label">Enquire</span></div><div class="cat">' + esc(p.fit ? p.fit : (p.kind === "saddle" ? "Saddle mount" : "")) + '</div></div></a>';
    }
    function apply() {
      var q = state.q.trim().toLowerCase();
      var list = items.filter(function (p) {
        if (state.type && p.ptype !== state.type) return false;
        if (state.bike && !(p.bike === state.bike || p.bike === "Universal")) return false;
        if (q && (p.name + " " + p.bike + " " + p.ptype).toLowerCase().indexOf(q) < 0 && p.bike !== "Universal") return false;
        return true;
      });
      grid.innerHTML = list.map(card).join("");
      count.textContent = list.length + (list.length === 1 ? " part" : " parts") + (state.bike ? " for " + state.bike : "");
      empty.hidden = list.length > 0;
      $$("[data-rf-type] button", root).forEach(function (b) { b.classList.toggle("on", b.dataset.t === state.type); });
    }
    $("[data-rf-bike]").addEventListener("change", function (e) { state.bike = e.target.value; apply(); });
    $("[data-rf-q]").addEventListener("input", function (e) { state.q = e.target.value; apply(); });
    $("[data-rf-type]").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; state.type = b.dataset.t; apply(); });
    apply();
  }

  /* ---------- checkout ---------- */
  var SB_URL = "https://aeszkgesbqxfqzuwintb.supabase.co";
  var SB_KEY = "sb_publishable_HLEeqpfnhWJ3kr_AHJIffA_9FOE0aHV";
  function initCheckout() {
    var root = $("[data-checkout]"); if (!root) return;
    var list = $("[data-co-items]"), form = $("#co-form");
    function render() {
      if (!cart.length) { root.classList.add("is-empty"); list.innerHTML = ""; return; }
      root.classList.remove("is-empty");
      var sub = subtotal(), ship = shipping(sub), left = Math.max(0, DATA.shipping.freeOver - sub);
      list.innerHTML = cart.map(function (i) {
        return '<div class="cart-line">' + imgTag(i.img, i.name, "cart-thumb", 'width="66" height="82"') + '<div class="cart-info"><div class="cart-row"><span class="label">' + esc(i.name) + '</span><span class="label">' + money(i.price * i.qty) + '</span></div>' + (i.variant ? '<div class="cart-var">' + esc(i.variant) + '</div>' : "") + '<div class="cart-var">Qty ' + i.qty + '</div></div></div>';
      }).join("");
      $("[data-co-sub]").textContent = money(sub); $("[data-co-ship]").textContent = ship ? money(ship) : "Free"; $("[data-co-total]").textContent = money(sub + ship);
      $("[data-co-note]").textContent = left > 0 ? "Add " + money(left) + " more for free delivery" : "You've got free delivery";
    }
    render();
    function err(name, msg) { var f = form.elements[name]; var m = f.parentNode.querySelector(".ferr"); if (!m) { m = document.createElement("span"); m.className = "ferr"; f.parentNode.appendChild(m); } m.textContent = msg || ""; f.classList.toggle("bad", !!msg); return !!msg; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = {}; ["name", "email", "phone", "address", "notes"].forEach(function (k) { v[k] = form.elements[k].value.trim(); });
      var bad = false;
      bad = err("name", v.name.length < 2 ? "Please enter your name" : "") || bad;
      bad = err("email", !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email) ? "Please enter a valid email" : "") || bad;
      bad = err("phone", v.phone.replace(/\D/g, "").length < 8 ? "Please enter a valid phone number" : "") || bad;
      bad = err("address", v.address.length < 8 ? "Please enter your delivery address" : "") || bad;
      if (bad || !cart.length) return;
      var btn = $("#co-submit"), msg = $("#co-msg"); btn.disabled = true; btn.textContent = "Creating order…"; msg.textContent = "";
      var sub = subtotal(), ship = shipping(sub), total = sub + ship;
      var orderNumber = "BNB-" + Date.now().toString(36).toUpperCase().slice(-6) + Math.random().toString(36).slice(2, 4).toUpperCase();
      var orderId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : null;
      var sb = window.supabase.createClient(SB_URL, SB_KEY);
      var items;
      Promise.resolve().then(function () {
        return sb.from("orders").insert({ id: orderId, order_number: orderNumber, customer_name: v.name, email: v.email, phone: v.phone, delivery_address: v.address, delivery_notes: v.notes || null, status: "pending_payment", subtotal_sgd: sub, shipping_fee_sgd: ship, total_sgd: total });
      }).then(function (r) {
        if (r.error) throw r.error;
        items = cart.map(function (i) { return { order_id: orderId, sku: i.id.toUpperCase(), name: i.name, colour: i.variant || "-", size: "One size", qty: i.qty, unit_price_sgd: i.price, line_total_sgd: i.qty * i.price }; });
        return sb.from("order_items").insert(items);
      }).then(function (r) {
        if (r.error) throw r.error;
        try { localStorage.removeItem(CART_KEY); } catch (x) {}
        btn.textContent = "Redirecting to payment…";
        return sb.functions.invoke("create-payment", { body: { order_id: orderId } });
      }).then(function (r) {
        if (r.error || !r.data || r.data.error) throw new Error((r.error && r.error.message) || (r.data && r.data.error) || "Could not create payment link");
        window.location.href = r.data.checkout_url;
      }).catch(function (ex) {
        console.error(ex);
        msg.className = "ferr show"; msg.textContent = "We couldn't complete your order just now (" + (ex.message || ex) + "). Please WhatsApp us on +65 8722 2610 and quote " + orderNumber + ".";
        btn.disabled = false; btn.textContent = "Try again";
      });
    });
  }

  /* ---------- boot ---------- */
  updateBadge();
  load().then(function () { buildCartDrawer(); renderCart(); initShop(); initBrandGrids(); initFinder(); initProduct(); initCheckout(); updateBadge(); });
  window.BNB = { openCart: function () { load().then(openCart); }, cart: cart };
})();
