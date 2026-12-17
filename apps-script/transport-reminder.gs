/*
 * Bike transportation reminder: emails the owner when a pickup is within 48 hours.
 * Add as a NEW file in the same Apps Script project as bnb-rental.gs (uses its OWNER_EMAIL).
 * Script Properties needed: TRANSPORT_TOKEN. Run setupTransportReminder once.
 */
var TR_SB = 'https://aneuljjitpxjvsfucwkq.supabase.co';
var TR_KEY = 'sb_publishable_3HBGJIBmOxzpks_WV2YH9Q_ogbuU9UP';

function setupTransportReminder() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sendTransportReminders') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendTransportReminders').timeBased().everyHours(1).create();
  sendTransportReminders();
  Logger.log('Transport reminder is on. It checks every hour.');
}

/* Emails every trip in the next 48 hours, even ones already emailed. For testing. */
function sendTransportRemindersNow() { sendTransportReminders(true); }

function sendTransportReminders(force) {
  force = force === true; // a trigger passes an event object here
  var props = PropertiesService.getScriptProperties(), token = props.getProperty('TRANSPORT_TOKEN');
  if (!token) throw new Error('Add the TRANSPORT_TOKEN script property first.');
  var res = UrlFetchApp.fetch(TR_SB + '/rest/v1/rpc/transport_due', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: TR_KEY, Authorization: 'Bearer ' + TR_KEY },
    payload: JSON.stringify({ p_token: token })
  });
  if (res.getResponseCode() !== 200) throw new Error('Could not read transport jobs: ' + res.getContentText());
  JSON.parse(res.getContentText()).forEach(function (j) {
    var flag = 'trn_' + j.ref + '_' + j.leg_no + '_' + j.pickup;
    if (!force && props.getProperty(flag)) return;
    var d = j.driver || {}, hasDriver = !!(d.name || d.phone), l = j.leg;
    var warn = [];
    if (!hasDriver) warn.push('NO DRIVER DETAILS entered yet');
    if (j.status !== 'confirmed') warn.push('Status is "' + j.status + '", not Confirmed');
    var lines = [
      warn.length ? 'CHECK: ' + warn.join('. ') + '.' : 'Driver is recorded. Reconfirm with the transport company.',
      '',
      'Pickup: ' + j.pickup,
      'Job: ' + j.ref + ' (' + (l.type === 'arrival' ? 'destination to home' : 'home to destination') + ')',
      'Customer: ' + j.name + ' ' + j.mobile,
      'Passengers: ' + l.pax + ' | Bike boxes: ' + l.boxes
    ];
    if (l.flight_no) lines.push('Flight: ' + l.flight_no + ' ' + (l.flight_date || '') + ' ' + (l.flight_time || ''));
    if (l.dest) lines.push('Destination: ' + [l.dest.name, l.dest.postal].filter(String).join(' '));
    (l.stops || []).forEach(function (s, i) { lines.push('Stop ' + (i + 1) + ': ' + [s.address, s.name, s.phone].filter(String).join(' ')); });
    lines.push('', 'Driver: ' + (hasDriver ? [d.name, d.phone, d.plate].filter(String).join(' · ') : '-'), '', 'https://bikeandbutter.com/bnbhq/');
    MailApp.sendEmail({ to: OWNER_EMAIL, subject: (warn.length ? '[CHECK] ' : '') + 'Bike transport ' + j.pickup + ' · ' + j.name + ' · ' + j.ref, body: lines.join('\n') });
    props.setProperty(flag, '1');
  });
}
