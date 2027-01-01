// ═════════════════════════ Bergen (ENBR): Academy guided exercises ═════════════════════════
// The six exercises of the Seven Mountains endorsement (schedules in enbr.js EXERCISES, keys bedep, bearr, behdep, beharr, below, bemix):
// a departure from Delivery to its SID, the point merge, a helicopter out and one in on the spots of taxiway Yankee, one on the ILS in low
// cloud, and all of it together on runway 35.
Object.assign(COACH, (() => {
  const up = cs => { const a = A(cs); return !a && !!sn(cs).airborne || !!a && a.airborne; }, rolling = ['LINEUP', 'LINEDUP', 'TAKEOFF'], moved = ['TAXI', 'HOLDPT', ...rolling];
  const need = (cs, re) => { const a = A(cs); return !a || !re.test(a.need || ''); };
  const there = cs => () => !!A(cs) && A(cs).state !== 'PENDING';
  const heliOut = (cs, route, spot) => [
    { h: 'Clearance and start', p: `Press <b>Clearance and start</b>, or type <code>${cs} CLR</code>. ${route}`, cmd: `${cs} CLR`, ok: () => { const a = A(cs); return !a || a.clrd || a.airborne; }, wait: () => need(cs, /clearance/) },
    { h: 'Taxi to a spot on Yankee', p: `When its rotors are running: <code>${cs} TAXI</code>. ${spot}`, cmd: `${cs} TAXI`, ok: () => st(cs, ...moved) || up(cs), wait: () => need(cs, /taxi/) },
    { h: 'Clear for take-off', p: `The spot is only 95 metres from the runway edge, so it goes between the aeroplanes. The panel shows whether anything is in the way: <code>${cs} CTO</code>.`, cmd: `${cs} CTO`, ok: () => { const a = A(cs); return !a || a.cto || a.airborne; }, wait: () => need(cs, /departure|Lined/) },
    { h: 'To Approach', p: `After take-off it asks for a transfer: <code>${cs} HO</code>.`, cmd: `${cs} HO`, ok: () => { const a = A(cs); return !a || a.handed || (a.airborne && a.freq === 'RAD'); }, wait: () => need(cs, /transfer/) }
  ];
  const heliIn = (cs, join, app, land) => [
    { h: 'Clear it to join', p: join, cmd: `${cs} JOIN`, ok: () => { const a = A(cs); return !!a && (a.h.join || a.ground); }, wait: () => !(A(cs) && A(cs).need) },
    { h: 'Clear the approach', p: app, cmd: `${cs} APP`, ok: () => { const a = A(cs); return !!a && (!!a.h.app || !!a.h.fin || a.ground); }, wait: () => { const a = A(cs); return !a || !a.h.join; } },
    { h: 'Transfer to the Tower', p: `<code>${cs} HO</code> when it asks.`, cmd: `${cs} HO`, ok: () => { const a = A(cs); return !!a && (a.freq === 'TWR' || a.ground); }, wait: () => need(cs, /Tower/) },
    { h: 'Clear to land', p: land, cmd: `${cs} CTL`, ok: () => { const a = A(cs); return !!a && (a.ctl || a.ground); }, wait: () => { const a = A(cs); return !a || !a.h.fin; } },
    { h: 'Taxi it to its stand', p: `Once down it asks for its stand: <code>${cs} TAXI</code>.`, cmd: `${cs} TAXI`, ok: () => { const a = A(cs); return !!sn(cs).onstand || !!a && ['TAXI', 'ONSPOT', 'PARKED'].includes(a.state); }, wait: () => need(cs, /taxi/) }
  ];
  const land = (cs, rw, fix) => [
    { h: 'Clear the ILS', p: `Give it the approach as it turns in towards ${fix}: <code>${cs} APP ${rw}</code>.`, cmd: `${cs} APP ${rw}`, ok: () => !!(A(cs) && A(cs).app) || sn(cs).landed, wait: () => !A(cs) || A(cs).state === 'PENDING' },
    { h: 'Transfer to the Tower', p: `Once it is established, send it to Flesland Tower on 119.105: <code>${cs} HO</code>.`, cmd: `${cs} HO`, ok: () => (A(cs) && A(cs).freq === 'TWR') || sn(cs).landed, wait: () => { const a = A(cs); return !a || !a.app; } },
    { h: 'Clear to land', p: `Type <code>${cs} CTL</code> before three miles.`, cmd: `${cs} CTL`, ok: () => !!(A(cs) && A(cs).ctl) || sn(cs).landed }
  ];
  const clr = (cs, p) => ({ h: 'Give the clearance', p, cmd: `${cs} CLR`, ok: () => { const a = A(cs); return !!a && (a.clrd || a.pushed || /start-up/i.test(a.need || '') || a.state !== 'PARKED'); }, wait: () => need(cs, /clearance/i) });
  return {
    bedep: [
      clr('SAS262', 'SAS262, an A320neo on stand 17, is going to Oslo and calls Flesland Delivery. Press <b>Clearance</b> or type <code>SAS262 CLR</code>: that reads out the GOKAB departure, 6,000 feet and the squawk.'),
      { h: 'Start-up and push', p: 'It calls Ground for its start-up. Press <b>Push</b>, or type <code>SAS262 PUSH</code>.', cmd: 'SAS262 PUSH', ok: () => !!(A('SAS262') && A('SAS262').pushed) || st('SAS262', ...moved), wait: () => need('SAS262', /start-up/i) },
      { h: 'Taxi to A1', p: 'Runway 17 departures go north to A1 for the full length. Type <code>SAS262 TAXI</code> when it reports ready. If a helicopter is using a spot on Yankee, an aeroplane stops short of it by itself.', cmd: 'SAS262 TAXI', ok: () => st('SAS262', ...moved) || up('SAS262'), wait: () => { const a = A('SAS262'); return !a || !a.need; } },
      { h: 'Line up and clear for take-off', p: 'At A1: <code>SAS262 LU</code>, then <code>SAS262 CTO</code>. Bergen’s departures need no release.', cmd: ['SAS262 LU', 'SAS262 CTO'], ok: () => st('SAS262', 'TAKEOFF') || up('SAS262') || sn('SAS262').takeoff, wait: () => !st('SAS262', 'HOLDPT', ...rolling) },
      { h: 'Transfer to Approach', p: 'The SID goes straight ahead to UNPUT and then turns east for Oslo. Once it is airborne: <code>SAS262 HO</code>.', cmd: 'SAS262 HO', ok: () => (A('SAS262') && A('SAS262').freq === 'RAD') || sn('SAS262').exit }
    ],
    bearr: [
      { h: 'An arrival for the western arc', p: 'KLM1163, an Embraer from Amsterdam, checks in from the south for ALUVA. Its STAR leads to IRLOB and round an arc ten miles from NEPAM, level at 5,000 feet. Arrivals from the east fly an arc round GILVA at 7,000.', ok: there('KLM1163') },
      { h: 'Turn it off the arc', p: 'From any point on the arc NEPAM is ten miles away, so you choose the moment. With nobody ahead, send it straight in: <code>KLM1163 DCT NEPAM</code>, and down to 4,000 feet: <code>KLM1163 A40</code>.', cmd: ['KLM1163 DCT NEPAM', 'KLM1163 A40'], ok: () => { const a = A('KLM1163'); return !!a && (!!a.app || !!a.route && ['NEPAM', 'BABLU'].includes(a.route[0])) || sn('KLM1163').landed; } },
      ...land('KLM1163', '17', 'BABLU'),
      { h: 'Watch it vacate', p: 'Every exit is on the left, towards the terminal.', ok: () => sn('KLM1163').landed && !!A('KLM1163') && !A('KLM1163').onRwy },
      taxiInStep('KLM1163', 'Press <b>Taxi to stand</b> or type <code>KLM1163 TAXI</code>.')
    ],
    behdep: [
      { h: 'Crew change for Troll', p: 'HKS41A, a CHC S-92, telephony Helibus, takes 18 people to Troll A, 49 miles out. Press <b>Helicopters</b> at the top for the desk with every offshore flight.', ok: () => { const a = A('HKS41A'); return !a || !!a.need || a.clrd; } },
      ...heliOut('HKS41A', 'With runway 17 in use it leaves to the south, by GURI and NARØY, at 1,000 feet.', 'It goes to the spot nearest its stand, Delta or Echo. You can choose: <code>HKS41A TAXI C</code>.'),
      { h: 'Hand it to Polaris', p: 'Further out it asks again: <code>HKS41A HO</code> passes it to Polaris Control’s offshore sector.', cmd: 'HKS41A HO', ok: () => { const a = A('HKS41A'); return !a || a.handed; }, wait: () => { const a = A('HKS41A'); return !a || a.freq !== 'RAD' || !/transfer/.test(a.need || ''); } }
    ],
    beharr: [
      { h: 'Home from Oseberg', p: 'NOR27, one of Bristow’s, telephony Norske, is on its way in from Oseberg A with 15 on board. It needs your clearance before it enters the control zone.', ok: () => { const a = A('NOR27'); return !!a && (a.need === 'Request joining' || a.h.join || a.airborne && a.state !== 'PRE'); } },
      ...heliIn('NOR27', 'Type <code>NOR27 JOIN</code>. It comes by VENIN, NAPP, Bildøy and BEVER at 1,000 feet.', 'The sea is on one side of the runway and Yankee on the other, so it has to cross. <code>NOR27 APP</code> clears it to a spot; if an aeroplane is landing it circles west of the runway and passes behind.', 'Look at the spot and at the runway, then <code>NOR27 CTL</code>. Delta and Echo are too close together to use at the same time.')
    ],
    below: [
      { h: 'Rain, and cloud at 500 feet', p: 'Too low for the visual routes, so HKS55 comes in on instruments like the aeroplanes. WIF532, a Dash 8 from Stavanger, is on its way too: decide who goes first.', ok: () => !!A('HKS55') || !!A('WIF532') },
      ...heliIn('HKS55', '<code>HKS55 JOIN</code> clears it to VENIN at 2,000 feet.', '<code>HKS55 APP</code> gives it the ILS to runway 17. It flies the final at 110 to 120 knots, so leave room behind it.', '<code>HKS55 CTL</code>. This time it lands on the runway, and turns off to the left.'),
      ...land('WIF532', '17', 'BABLU')
    ],
    bemix: [
      { h: 'Runway 35, everyone at once', p: 'The wind has gone north. NOZ612 is coming from Oslo, WIF589 on stand 11 is going to Kristiansand, LTR12 is about to leave for Martin Linge and HKS23C is on its way home from Troll B.', ok: () => !!A('LTR12') || !!A('HKS23C') },
      { h: 'Join the inbound helicopter', p: 'With 35 in use the inbounds come from the south, by NARØY and GURI: <code>HKS23C JOIN</code>.', cmd: 'HKS23C JOIN', ok: () => { const a = A('HKS23C'); return !!a && (a.h.join || a.ground); }, wait: () => !(A('HKS23C') && A('HKS23C').need) },
      clr('WIF589', 'WIF589 calls Delivery: <code>WIF589 CLR</code>. Its departure is the TINIG Two Delta.'),
      { h: 'Start LTR12 and WIF589', p: '<code>LTR12 CLR</code>, and <code>WIF589 TAXI</code> when it calls. Stand 11 is left forwards, so there is no tug and no push: that starts it up and sends it to A8, the holding point for a turboprop.', get cmd(){ const a = A('LTR12'); return a && !a.clrd ? 'LTR12 CLR' : 'WIF589 TAXI'; }, ok: () => { const a = A('LTR12'), b = A('WIF589'); return (!a || a.clrd || a.airborne) && (!b || b.pushed || b.state !== 'PARKED'); }, wait: () => { const a = A('LTR12'), b = A('WIF589'); return !(a && a.need && !a.clrd) && !(b && b.need); } },
      { h: 'Get LTR12 away', p: 'Stand 85 is at the north end, next to spot Bravo: <code>LTR12 TAXI</code>, then <code>LTR12 CTO</code>.', get cmd(){ const a = A('LTR12'); return a && a.state === 'PARKED' ? 'LTR12 TAXI' : 'LTR12 CTO'; }, ok: () => up('LTR12'), wait: () => need('LTR12', /taxi|departure|Lined/) },
      { h: 'Land HKS23C', p: '<code>HKS23C APP</code>, <code>HKS23C HO</code> when it asks, then <code>HKS23C CTL</code>.', get cmd(){ const a = A('HKS23C'); return a && !a.h.app && !a.h.fin ? 'HKS23C APP' : a && /Tower/.test(a.need || '') ? 'HKS23C HO' : 'HKS23C CTL'; }, ok: () => { const a = A('HKS23C'); return !!sn('HKS23C').landed || !!a && a.ground; }, wait: () => { const a = A('HKS23C'); return !a || !a.h.join || need('HKS23C', /approach|landing|Tower/); } },
      { h: 'Land NOZ612', p: 'From Oslo it flies the eastern arc round GODID: <code>NOZ612 APP 35</code> when it is clear of the others, then <code>NOZ612 HO CTL</code>.', get cmd(){ const a = A('NOZ612'); return a && !a.app ? 'NOZ612 APP 35' : 'NOZ612 HO CTL'; }, ok: () => !!(A('NOZ612') && A('NOZ612').ctl) || sn('NOZ612').landed, wait: () => !A('NOZ612') || A('NOZ612').state === 'PENDING' },
      { h: 'Depart WIF589', p: 'It waits at A8. When the runway is free and nothing is close on final: <code>WIF589 CTO</code>.', cmd: 'WIF589 CTO', ok: () => up('WIF589') || !!sn('WIF589').takeoff, wait: () => !st('WIF589', 'HOLDPT', 'LINEDUP') }
    ]
  };
})());
