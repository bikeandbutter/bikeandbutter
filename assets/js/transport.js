/* /transport/ — live quote + booking request -> Supabase `transport_bookings` (anon insert only). */
(function () {
  "use strict";
  var SB = "https://aneuljjitpxjvsfucwkq.supabase.co", KEY = "sb_publishable_3HBGJIBmOxzpks_WV2YH9Q_ogbuU9UP", WA = "6587222610";
  var T = window.BNBTransport, P = T.prices;
  var form = document.getElementById("tr-form"); if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var round = $("tr-round"), first = "departure";

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function field(label, key, attrs, wide) {
    return '<label class="field' + (wide ? " tr-wide" : "") + '"><span class="label label-muted">' + label + '</span><input data-k="' + key + '" ' + (attrs || "") + "></label>";
  }
  function stepper(key, label, price, min, max) {
    return '<div class="tr-step" data-step="' + key + '" data-min="' + min + '" data-max="' + max + '"><div><strong>' + label + '</strong><span class="label-muted">' + price + "</span></div>" +
      '<div class="tr-ctl"><button type="button" data-d="-1" aria-label="Fewer: ' + label + '">−</button><output aria-live="polite">' + min + '</output><button type="button" data-d="1" aria-label="More: ' + label + '">+</button></div></div>';
  }
  function stopHtml(type, i) {
    var word = type === "arrival" ? "Drop-off" : "Pickup";
    return '<div class="tr-stop"><div class="tr-stop-h"><span class="label">' + word + " " + (i + 1) + "</span>" + (i ? '<button type="button" class="tr-del">Remove</button>' : "") + "</div>" +
      field("Postal code *", "address", 'autocomplete="' + (i ? "off" : "postal-code") + '" maxlength="200" placeholder="e.g. 640491 (add block or unit if you like)"', true) +
      '<div class="tr-row">' + field("Contact name (optional)", "name", 'maxlength="80"') + field("Contact number (optional)", "phone", 'type="tel" maxlength="30"') + "</div></div>";
  }
  function legHtml(type, other) {
    var dep = type === "departure", flight;
    if (other) {
      var k = dep ? "pickup" : "flight";
      flight = '<div class="tr-row">' + field("Destination postal code *", "dest_postal", 'inputmode="numeric" maxlength="6" placeholder="6 digits"') +
        field("Destination name (optional)", "dest_name", 'maxlength="80" placeholder="e.g. Tanah Merah Ferry Terminal"') +
        field("Pickup date *", k + "_date", 'type="date"') + field("Pickup time *", k + "_time", 'type="time"') + "</div>" +
        field("Ferry or trip details (optional)", "note", 'maxlength="120" placeholder="e.g. ferry departs 3pm"', true);
    } else {
      flight = '<div class="tr-row">' + field("Flight number *", "flight_no", 'maxlength="12" placeholder="e.g. SQ 322" autocapitalize="characters"') +
        field("Terminal (optional)", "terminal", 'maxlength="20" placeholder="e.g. T3"') +
        field((dep ? "Departure" : "Landing") + " date *", "flight_date", 'type="date"') +
        field((dep ? "Scheduled departure time *" : "Scheduled landing time *"), "flight_time", 'type="time"') +
        (dep ? field("Pickup date *", "pickup_date", 'type="date"') + field("Pickup time *", "pickup_time", 'type="time"') : "") + "</div>" +
        (dep ? '<p class="tr-tip" data-tip hidden></p>' : '<p class="tr-note">Your driver meets you at the arrival hall. The time surcharge follows your scheduled landing time.</p>');
    }
    return '<h2 class="tr-h">' + (dep ? "Home to Destination" : "Destination to Home") + "</h2>" +
      '<label class="tr-check"><input type="checkbox" data-other' + (other ? " checked" : "") + "><span>My " + (dep ? "destination" : "starting point") + " is not Changi Airport</span></label>" +
      flight +
      stepper("pax", "Passengers", "1 included, then +S$" + P.pax + " each", 1, P.maxPax) +
      stepper("boxes", "Bike boxes", "+S$" + P.box + " each", 0, P.maxBox) +
      '<div class="tr-stops">' + stopHtml(type, 0) + "</div>" +
      '<button type="button" class="btn btn-line tr-add">+ Add another ' + (dep ? "pickup" : "drop-off") + " (+S$" + P.stop + ")</button>" +
      field("Other luggage (optional)", "luggage", 'maxlength="200" placeholder="e.g. 2 suitcases"', true);
  }

  var legs = [$("tr-leg1"), $("tr-leg2")];
  function typeOf(el) { return el.dataset.type; }
  function build(el, type, other) { el.dataset.type = type; el.innerHTML = legHtml(type, other); }
  function q(el, k) { var i = el.querySelector('[data-k="' + k + '"]'); return i ? i.value.trim() : ""; }
  function setStep(el, key, v) {
    var s = el.querySelector('[data-step="' + key + '"]'), min = +s.dataset.min, max = +s.dataset.max;
    v = Math.min(max, Math.max(min, v)); s.querySelector("output").textContent = v;
    s.querySelector('[data-d="-1"]').disabled = v <= min; s.querySelector('[data-d="1"]').disabled = v >= max;
  }
  function stepVal(el, key) { return +el.querySelector('[data-step="' + key + '"] output').textContent; }
  function read(el) {
    var l = { type: typeOf(el), pax: stepVal(el, "pax"), boxes: stepVal(el, "boxes") };
    ["flight_no", "terminal", "flight_date", "flight_time", "pickup_date", "pickup_time", "luggage"].forEach(function (k) { var v = q(el, k); if (v) l[k] = v; });
    if (l.flight_no) l.flight_no = l.flight_no.toUpperCase();
    if (el.querySelector("[data-other]").checked) {
      l.dest = { postal: q(el, "dest_postal") };
      if (q(el, "dest_name")) l.dest.name = q(el, "dest_name");
      if (q(el, "note")) l.note = q(el, "note");
    }
    l.stops = [].map.call(el.querySelectorAll(".tr-stop"), function (s) {
      var o = { address: q(s, "address") };
      if (q(s, "name")) o.name = q(s, "name");
      if (q(s, "phone")) o.phone = q(s, "phone");
      return o;
    });
    return l;
  }
  /* Rebuild a trip (other direction or destination type) without losing what was typed */
  function rebuild(el, type, other) {
    var a = read(el), typed = {};
    [].forEach.call(el.querySelectorAll("[data-k]"), function (i) { if (!i.closest(".tr-stop") && i.value) typed[i.dataset.k] = i.value; });
    build(el, type, other); carry(el, a);
    [].forEach.call(el.querySelectorAll("[data-k]"), function (i) { if (!i.closest(".tr-stop") && typed[i.dataset.k]) i.value = typed[i.dataset.k]; });
  }
  /* Put people, boxes and stops into a trip */
  function carry(el, a) {
    setStep(el, "pax", a.pax); setStep(el, "boxes", a.boxes);
    a.stops.forEach(function (s, i) {
      if (i) addStop(el);
      var row = el.querySelectorAll(".tr-stop")[i];
      ["address", "name", "phone"].forEach(function (k) { row.querySelector('[data-k="' + k + '"]').value = s[k] || ""; });
    });
    renumber(el);
  }
  function setDest(el, d) {
    if (!d) return;
    el.querySelector('[data-k="dest_postal"]').value = d.postal; el.querySelector('[data-k="dest_name"]').value = d.name || "";
  }
  function active() { return round.checked && legs[1].dataset.type ? legs : [legs[0]]; }

  function renumber(el) {
    var word = typeOf(el) === "arrival" ? "Drop-off" : "Pickup";
    var stops = el.querySelectorAll(".tr-stop");
    [].forEach.call(stops, function (s, i) { s.querySelector(".label").textContent = word + " " + (i + 1); });
    el.querySelector(".tr-add").hidden = stops.length >= P.maxStops;
  }
  function addStop(el) {
    var box = el.querySelector(".tr-stops"), n = box.children.length;
    if (n >= P.maxStops) return;
    box.insertAdjacentHTML("beforeend", stopHtml(typeOf(el), n)); renumber(el);
  }

  function update() {
    var now = new Date(), total = 0, html = "";
    active().forEach(function (el) {
      var l = read(el), r = T.quoteLeg(l, now); total += r.total;
      html += '<p class="label label-muted">' + (l.type === "arrival" ? "Destination to Home" : "Home to Destination") + "</p><dl>" +
        r.lines.map(function (x) { return "<div><dt>" + esc(x[0]) + "</dt><dd>S$" + x[1] + "</dd></div>"; }).join("") + "</dl>";
      var tip = el.querySelector("[data-tip]");
      if (tip) {
        var f = T.at(l.flight_date, l.flight_time), p = T.at(l.pickup_date, l.pickup_time);
        var gap = f && p ? (f - p) / 36e5 : null;
        tip.hidden = !(gap !== null && gap < 3);
        tip.textContent = gap === null ? "" : gap <= 0 ? "Your pickup is not before your flight. Please check the dates and times." :
          "Suggestion: pick a time at least 3 hours before your flight to leave room for check-in with a bike box. You can still send this booking.";
      }
    });
    $("tr-lines").innerHTML = html;
    $("tr-total").textContent = "S$" + total;
    $("tr-bar-total").textContent = "S$" + total;
    var timed = active().every(function (el) { var l = read(el); return T.jobDate(l) && T.jobTime(l); });
    $("tr-est").textContent = timed ? "Total for this booking" : "Estimate so far. Add your dates and times for any surcharges.";
    return total;
  }

  form.addEventListener("input", function (e) { if (e.target.matches("[data-other]")) return; if (e.target.classList.contains("bad")) { e.target.classList.remove("bad"); $("tr-err").className = "ferr"; $("tr-err").textContent = ""; } update(); });
  form.addEventListener("click", function (e) {
    var el = e.target.closest(".tr-leg"); if (!el) return;
    var step = e.target.closest("[data-d]");
    if (step) { var key = step.closest("[data-step]").dataset.step; setStep(el, key, stepVal(el, key) + +step.dataset.d); update(); }
    if (e.target.closest(".tr-add")) { addStop(el); update(); }
    if (e.target.closest(".tr-del")) { e.target.closest(".tr-stop").remove(); renumber(el); update(); }
  });

  /* Return leg: opposite direction, starting with the same people, boxes, addresses and destination */
  function openReturn() {
    var a = read(legs[0]), b = legs[1];
    build(b, a.type === "departure" ? "arrival" : "departure", !!a.dest);
    carry(b, a); b.querySelector('[data-k="luggage"]').value = a.luggage || ""; setDest(b, a.dest);
  }
  form.addEventListener("change", function (e) {
    if (!e.target.matches("[data-other]")) return;
    var el = e.target.closest(".tr-leg"), other = e.target.checked;
    e.target.checked = !other; /* read the fields as they were */
    rebuild(el, typeOf(el), other);
    if (el === legs[0] && round.checked) { rebuild(legs[1], typeOf(legs[1]), other); setDest(legs[1], read(legs[0]).dest); }
    update();
    if (other) el.querySelector('[data-k="dest_postal"]').focus();
  });
  function init(type) {
    first = type; build(legs[0], type); setStep(legs[0], "pax", 1); setStep(legs[0], "boxes", 0);
    if (round.checked) openReturn();
    update();
  }
  [].forEach.call(form.elements.direction, function (r) {
    r.addEventListener("change", function () {
      rebuild(legs[0], r.value, !!read(legs[0]).dest);
      if (round.checked) rebuild(legs[1], r.value === "departure" ? "arrival" : "departure", !!read(legs[1]).dest);
      update();
    });
  });
  round.addEventListener("change", function () { legs[1].hidden = !round.checked; if (round.checked) openReturn(); update(); });

  function fail(msg, input) {
    var err = $("tr-err"); err.className = "ferr show"; err.textContent = msg;
    if (input) { input.classList.add("bad"); input.focus(); }
    return false;
  }
  function validate() {
    [].forEach.call(form.querySelectorAll(".bad"), function (i) { i.classList.remove("bad"); });
    var list = active();
    for (var n = 0; n < list.length; n++) {
      var el = list[n], l = read(el), name = l.type === "arrival" ? "Destination to Home trip" : "Home to Destination trip";
      if (l.dest && !/^\d{6}$/.test(l.dest.postal)) return fail("Please enter the 6-digit postal code of your destination.", el.querySelector('[data-k="dest_postal"]'));
      var need = l.dest ? (l.type === "departure" ? ["pickup_date", "pickup_time"] : ["flight_date", "flight_time"])
        : ["flight_no", "flight_date", "flight_time"].concat(l.type === "departure" ? ["pickup_date", "pickup_time"] : []);
      for (var i = 0; i < need.length; i++) if (!l[need[i]]) return fail("Please fill in all the date, time and flight details for your " + name + ".", el.querySelector('[data-k="' + need[i] + '"]'));
      for (var s = 0; s < l.stops.length; s++) if (!/(^|\D)\d{6}(\D|$)/.test(l.stops[s].address))
        return fail("Please enter a 6-digit postal code for every stop on your " + name + ".", el.querySelectorAll('[data-k="address"]')[s]);
      if (T.at(T.jobDate(l), T.jobTime(l)) < new Date()) return fail("The " + name + " date and time has already passed.", el.querySelector('[data-k$="_date"]'));
      if (!l.dest && l.type === "departure" && T.at(l.pickup_date, l.pickup_time) >= T.at(l.flight_date, l.flight_time))
        return fail("Your pickup needs to be before your flight departs.", el.querySelector('[data-k="pickup_time"]'));
    }
    if (list.length === 2) {
      var a = read(list[0]), b = read(list[1]);
      if (T.at(T.jobDate(b), T.jobTime(b)) <= T.at(T.jobDate(a), T.jobTime(a))) return fail("Your second trip should be after your first one. Please check the dates.", list[1].querySelector('[data-k$="_date"]'));
    }
    var f = form.elements;
    if (f.name.value.trim().length < 2) return fail("Please enter your name.", f.name);
    if (f.phone.value.replace(/\D/g, "").length < 8) return fail("Please enter a WhatsApp number (at least 8 digits).", f.phone);
    var email = f.email.value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("That email doesn't look right. You can also leave it blank.", f.email);
    if (!f.agree.checked) return fail("Please tick the box to accept the booking terms.", f.agree);
    $("tr-err").className = "ferr"; $("tr-err").textContent = "";
    return true;
  }

  function message(row) {
    var out = ["Hi Bike & Butter, I'd like to book bike transportation.", "Ref: " + row.ref, "Name: " + row.name + " (" + row.mobile + ")", ""];
    row.legs.forEach(function (l) { out.push(T.legText(l)); out.push("Fare: S$" + l.fare, ""); });
    if (row.remarks) out.push("Remarks: " + row.remarks, "");
    out.push("TOTAL: S$" + row.total);
    out.push("I accept the booking terms and understand this is confirmed only after your reply.");
    return out.join("\n");
  }

  var shown = null;
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = form.elements, btn = $("tr-submit");
    if (f.website.value || !validate()) return;
    var now = new Date(), total = update();
    /* The price can move while the form is open (72-hour urgent rule), so make sure what is sent is what was shown */
    var list = active().map(function (el) { var l = read(el); l.fare = T.quoteLeg(l, now).total; return l; });
    var d = new Date(now.getTime() + 8 * 36e5).toISOString().slice(2, 10).replace(/-/g, "");
    var ref = shown || (shown = "BT" + d + "-" + Math.random().toString(36).slice(2, 6).toUpperCase());
    var row = { ref: ref, name: f.name.value.trim().slice(0, 120), mobile: f.phone.value.trim().slice(0, 30), email: f.email.value.trim().slice(0, 200) || null,
      remarks: f.remarks.value.trim().slice(0, 1000) || null, legs: list, total: total, agreed_terms_at: now.toISOString() };
    var wa = "https://wa.me/" + WA + "?text=" + encodeURIComponent(message(row));
    btn.disabled = true; btn.textContent = "Sending…";
    function done(saved) {
      $("tr-wa").href = wa; $("tr-ref").textContent = ref; $("tr-ok-total").textContent = "S$" + total;
      $("tr-ok-lead").textContent = saved ? "One more step: send us the summary on WhatsApp. Your booking is confirmed only when we reply to confirm it. Driver details follow closer to your trip date."
        : "We couldn't save your request online, so please send it to us on WhatsApp. All your details are already filled in. Your booking is confirmed only when we reply.";
      $("tr-wrap").hidden = true; $("tr-ok").hidden = false; window.scrollTo(0, 0);
    }
    fetch(SB + "/rest/v1/transport_bookings", { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(row) })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); done(true); if (window.gtag) gtag("event", "generate_lead", { method: "transport_form", value: total, currency: "SGD" }); })
      .catch(function (x) { console.error(x); done(false); });
  });

  init(first);
})();
