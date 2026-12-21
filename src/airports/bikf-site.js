// ═════════════════════════ Keflavik (BIKF): Academy guided exercises ═════════════════════════
// The three Keflavik exercises (schedules in bikf.js EXERCISES, keys odep, oarr, omix). Keflavik has two runways that cross at the middle of the
// field, 01/19 and 10/28, used one at a time: the runway with the best wind, 19 or 10 in the usual south-easterly to southerly, 01 or 28 otherwise.
// The STARs end at a point (DEXON, RENDU on 01; SONAX, NONBO, VESOX on 10; ELVUM, VALUX on 19; ADOVA, OLGES, LUKAR on 28) from which Keflavik
// Approach vectors to the ILS. QNH in hectopascals, transition altitude 7,000 ft, initial climb 3,000 ft.
Object.assign(COACH, {
  odep: [
    { h: 'Wait for the call', p: 'ICE454, an Icelandair 737 MAX at stand 5 on the terminal apron, is going to London Heathrow. Runway 19 is in use: it taxis north to N-4 or N-3 at the end of the runway. In a moment the crew calls for start-up and push.', cmd: null, ok: () => !!A('ICE454') && ['Request clearance','Request start-up'].includes(A('ICE454').need) || !!sn('ICE454').pushed },
    { h: 'Give the IFR clearance', p: 'The crew first calls Delivery for its clearance. Press <b>Clearance</b>, or type <code>ICE454 CLR</code>: it reads out the SID, the initial climb and the squawk, as suggested for you. To change it, add the new values: <code>ICE454 CLR A50</code> amends the initial climb, <code>ICE454 CLR SQK 4521</code> the squawk. Then the crew calls for start-up.', cmd: 'ICE454 CLR', ok: () => !!(A('ICE454') && A('ICE454').clrd) || st('ICE454','PUSH','READY','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('ICE454').airborne },
    { h: 'Clearance and push back', p: 'Press <b>Push</b>, or type <code>ICE454 PUSH</code>. In one call it gets its clearance (the DELES 2C departure from runway 19, climb 3,000 ft) and start-up and push. In winter weather with snow or freezing fog the crew asks for <b>de-icing</b> once it is ready to taxi: <code>ICE454 DEICE</code> sends it to a free pad on the west apron, and the holdover time starts when the last fluid goes on.', cmd: 'ICE454 PUSH', ok: () => !!A('ICE454') && ['PUSH', 'READY', 'TAXI', 'HOLDPT', 'LINEUP', 'LINEDUP'].includes(A('ICE454').state) || !!sn('ICE454').takeoff },
    { h: 'Taxi to runway 19', p: 'When it reports ready, press <b>Taxi…</b> and pick N-4 or N-3, or type <code>ICE454 TAXI</code> for the recommended route. Watch hot spot HS1: taxiing east on N-4 a crew can miss the holding point of runway 19.', cmd: 'ICE454 TAXI', ok: () => !!A('ICE454') && ['TAXI', 'HOLDPT', 'LINEUP', 'LINEDUP'].includes(A('ICE454').state) || !!sn('ICE454').takeoff },
    { h: 'Line up', p: 'When ICE454 is holding short, type <code>ICE454 LU</code>, "line up and wait". Runway 10/28 crosses 01/19 at the middle: only one runway is in use, so nothing lands across the departure.', cmd: 'ICE454 LU', ok: () => !!A('ICE454') && (A('ICE454').state === 'LINEDUP' || !!A('ICE454').cto) || !!sn('ICE454').takeoff },
    { h: 'Clear for take-off', p: 'Type <code>ICE454 CTO</code>. It climbs straight ahead to 500 ft before its first turn onto the DELES SID (NADP 2).', cmd: 'ICE454 CTO', ok: () => !!A('ICE454') && !!A('ICE454').cto || sn('ICE454').takeoff },
    { h: 'Climb and hand off', p: 'Once airborne it calls you climbing to 3,000 ft. Climb it with <code>ICE454 A240</code> and hand it on to Reykjavik Control with <code>ICE454 HO</code>.', cmd: 'ICE454 HO', ok: () => !!sn('ICE454').handed2 || !A('ICE454') || A('ICE454').kind === 'DEP' && !A('ICE454').ground && !!A('ICE454').handed }
  ],
  oarr: [
    { h: 'An arrival from the west', p: 'ICE632 from New York comes in on the DEVUD 3M, the STAR for runway 10, to NONBO at 3,000 ft. It checks in descending, with its type.', cmd: null, ok: () => !!A('ICE632') && A('ICE632').state !== 'PRE' || !!sn('ICE632').landed },
    { h: 'Towards the ILS 10', p: 'From NONBO it is vectored for CI10, the 10 intermediate fix at 3,000 ft. Send it on with <code>ICE632 DCT CI10</code> if the gap is right.', cmd: ['ICE632 DCT CI10'], ok: () => !!A('ICE632') && (!!A('ICE632').app || A('ICE632').route && A('ICE632').route.includes('CI10')) || sn('ICE632').landed },
    { h: 'Clear the ILS 10', p: 'Type <code>ICE632 APP</code>: "cleared ILS approach runway 10, report established". The ILS (IKF 109.50) is CAT II: the glidepath is joined at 1,800 ft, D5.3 IKF.', cmd: 'ICE632 APP', ok: () => !!A('ICE632') && !!A('ICE632').app || sn('ICE632').landed },
    { h: 'Tower and landing clearance', p: 'Send it to Keflavik Tower on 118.300 with <code>ICE632 HO</code>, then <code>ICE632 CTL</code>.', cmd: ['ICE632 HO', 'ICE632 CTL'], ok: () => !!(A('ICE632') && A('ICE632').ctl) || sn('ICE632').landed },
    taxiInStep('ICE632', 'It vacates onto M-1, E-4 or N-2 and calls you. Press <b>Taxi to stand</b> or type <code>ICE632 TAXI</code>.'),
    { h: 'Watch it taxi in', p: 'Once on its stand it turns round for its next flight.', ok: () => sn('ICE632').onstand || (!!A('ICE632') && A('ICE632').kind === 'DEP') }
  ],
  omix: [
    { h: 'Runway 19', p: 'Land 19 and depart 19. ICE500 is coming from Heathrow; ICE681, an Icelandair 737 MAX at stand 9, is going to Boston; EZY1823, an easyJet A320 at stand 73 on the east side, is going to Gatwick.', cmd: null, ok: () => true },
    { h: 'Push and taxi the departures', p: 'Push each one when it calls (<code>ICE681 PUSH</code>, <code>EZY1823 PUSH</code>) and taxi them with <code>TAXI</code>: both go north to N-4 or N-3 at the 19 end. Runway 10/28 is not in use: nothing crosses it.', cmd: ['ICE681 PUSH', 'EZY1823 PUSH', 'ICE681 TAXI', 'EZY1823 TAXI'], ok: () => ['ICE681', 'EZY1823'].every(c => !!A(c) && ['TAXI', 'HOLDPT', 'LINEUP', 'LINEDUP'].includes(A(c).state) || !!sn(c).takeoff) },
    { h: 'Bring ICE500 in', p: 'Vector ICE500 to the ILS 19 and clear it: <code>ICE500 APP</code>, then hand it to the Tower and clear it to land (<code>ICE500 HO CTL</code>).', cmd: ['ICE500 APP', 'ICE500 HO CTL'], ok: () => !!(A('ICE500') && A('ICE500').ctl) || sn('ICE500').landed },
    { h: 'Depart them', p: 'Land and depart on the same runway: each departure goes in a gap between the arrivals, and each needs its wake gap behind the one before. Line up and clear each one (<code>LU</code>, <code>CTO</code>).', cmd: ['EZY1823 LU', 'EZY1823 CTO', 'ICE681 LU', 'ICE681 CTO'], ok: () => ['ICE681', 'EZY1823'].every(c => !!sn(c).takeoff) },
    { h: 'Taxi ICE500 in', p: 'When it calls clear of 19, taxi it to its stand.', cmd: null, ok: () => sn('ICE500').onstand }
  ]
});

// ═════════════════════════ typical weather (bikf-wx.js) ═════════════════════════
// "Typical <month>": a METAR for this month from BIKF_WXCLIM (synthetic until the real archive can be fetched: see bikf-wx.js)
if (typeof BIKF_WXCLIM !== 'undefined' && typeof WX_PRESETS !== 'undefined') {
  const pick = () => { const L = BIKF_WXCLIM.m[new Date().getUTCMonth()] || BIKF_WXCLIM.m[0]; return 'BIKF ' + L[Math.floor(Math.random()*L.length)]; };
  const mon = new Date().toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  WX_PRESETS.clim = { name: `Typical ${mon} at Keflavik`, short: 'Typical', get metar(){ return pick(); } };
  if (typeof wxSel !== 'undefined' && wxSel && !wxSel.querySelector('option[value="clim"]')) {
    const o = document.createElement('option'); o.value = 'clim'; o.textContent = WX_PRESETS.clim.name + ' (modelled)'; wxSel.insertBefore(o, wxSel.firstChild);
  }
}
