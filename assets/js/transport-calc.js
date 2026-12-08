/* Bike transportation fares — shared by /transport/ (customer quote) and bnbhq. Times are Singapore time. */
(function (root) {
  "use strict";
  var P = { base: { departure: 55, arrival: 65 }, box: 5, pax: 5, stop: 10, urgent: 30, urgentHours: 72,
    maxPax: 4, maxBox: 4, maxStops: 4 };
  /* [from minute of day, surcharge] — each band runs until the next one starts */
  var BANDS = [[0, 15], [360, 10], [450, 5], [570, 0], [1080, 5], [1350, 10]];

  function timeSurcharge(hhmm) {
    var m = /^(\d{2}):(\d{2})/.exec(hhmm || ""); if (!m) return 0;
    var min = +m[1] * 60 + +m[2], s = 0;
    BANDS.forEach(function (b) { if (min >= b[0]) s = b[1]; });
    return s;
  }
  function at(date, time) { return date && time ? new Date(date + "T" + time.slice(0, 5) + ":00+08:00") : null; }
  /* The time that drives surcharges: pickup time (departure) or scheduled landing time (arrival) */
  function jobDate(l) { return l.type === "arrival" ? l.flight_date : l.pickup_date; }
  function jobTime(l) { return l.type === "arrival" ? l.flight_time : l.pickup_time; }

  function quoteLeg(l, now) {
    var dep = l.type !== "arrival", lines = [];
    var stops = Math.max(1, (l.stops || []).length), pax = Math.max(1, +l.pax || 1), box = Math.max(0, +l.boxes || 0);
    lines.push([(dep ? "Home to Destination" : "Destination to Home") + " base fare (1 passenger, 1 " + (dep ? "pickup" : "drop-off") + ")", P.base[dep ? "departure" : "arrival"]]);
    if (box) lines.push(["Bike box × " + box, box * P.box]);
    if (pax > 1) lines.push(["Extra passenger × " + (pax - 1), (pax - 1) * P.pax]);
    if (stops > 1) lines.push(["Extra stop × " + (stops - 1), (stops - 1) * P.stop]);
    var ts = timeSurcharge(jobTime(l));
    if (ts) lines.push(["Time surcharge (" + jobTime(l).slice(0, 5) + ")", ts]);
    var when = at(jobDate(l), jobTime(l));
    if (when && when - (now || new Date()) < P.urgentHours * 36e5) lines.push(["Urgent booking (under " + P.urgentHours + " hours)", P.urgent]);
    return { lines: lines, total: lines.reduce(function (a, x) { return a + x[1]; }, 0) };
  }

  function day(d) {
    if (!d) return "";
    return new Date(d + "T12:00:00+08:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Singapore" });
  }
  /* Job details block used in both WhatsApp messages. l.dest is set only when the destination is not Changi Airport. */
  function legText(l) {
    var dep = l.type !== "arrival", d = l.dest;
    var place = d ? (d.name ? d.name + ", " : "") + "S(" + d.postal + ")" : "Changi Airport";
    var out = [dep ? "HOME TO DESTINATION (to " + place + ")" : "DESTINATION TO HOME (from " + place + ")"];
    if (d) {
      out.push("Pickup: " + day(dep ? l.pickup_date : l.flight_date) + ", " + (dep ? l.pickup_time : l.flight_time));
      if (l.note) out.push("Trip details: " + l.note);
    } else {
      if (dep) out.push("Pickup: " + day(l.pickup_date) + ", " + l.pickup_time);
      out.push("Flight: " + l.flight_no + (l.terminal ? " (" + l.terminal + ")" : "") + (dep ? " departs " : " lands ") + day(l.flight_date) + ", " + l.flight_time);
    }
    out.push("Passengers: " + l.pax + " | Bike boxes: " + l.boxes);
    (l.stops || []).forEach(function (s, i) {
      var who = [s.name, s.phone].filter(Boolean).join(" ");
      out.push((dep ? "Pickup " : "Drop-off ") + (i + 1) + ": " + s.address + (who ? " (" + who + ")" : ""));
    });
    if (l.luggage) out.push("Other luggage: " + l.luggage);
    return out.join("\n");
  }

  root.BNBTransport = { prices: P, bands: BANDS, timeSurcharge: timeSurcharge, at: at, jobDate: jobDate, jobTime: jobTime, quoteLeg: quoteLeg, legText: legText, day: day };
  if (typeof module !== "undefined") module.exports = root.BNBTransport;
})(typeof window !== "undefined" ? window : globalThis);
