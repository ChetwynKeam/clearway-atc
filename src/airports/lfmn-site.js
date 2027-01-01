// ═════════════════════════ Nice (LFMN): Academy guided exercises ═════════════════════════
// The six exercises of the Côte d'Azur endorsement (schedules in lfmn.js EXERCISES, keys ncdep, ncarr, ncwest, nchdep, ncharr, ncmix).
// Two are helicopters: the Monaco shuttle out from Mike Echo, and in by Kopter Echo One to Mike Sierra. The last mixes everything.
Object.assign(COACH, (() => {
  const up = cs => { const a = A(cs); return !a && !!sn(cs).airborne || !!a && a.airborne; }, rolling = ['LINEUP', 'LINEDUP', 'TAKEOFF'], moved = ['TAXI', 'HOLDPT', ...rolling];
  const need = (cs, re) => { const a = A(cs); return !a || !re.test(a.need || ''); };
  // it has been over the landing runway: at or past the holding point of the other one
  const crossed = cs => { const a = A(cs); return up(cs) || !!a && (!!a.ncX && !a.hsAt || ['HOLDPT', ...rolling].includes(a.state)); };
  const cross = (cs, more) => ({ h: 'Cross runway 04L', p: `Every departure crosses the landing runway. It stops at Alfa 1 and calls. When nothing is on 04L or close on final, press <b>Cross runway 04L</b> or type <code>${cs} CROSS</code>.${more || ''}`, cmd: `${cs} CROSS`,
    ok: () => { const a = A(cs); if (a && a.hsAt) a.ncX = true; return crossed(cs); }, wait: () => { const a = A(cs); if (a && a.hsAt) a.ncX = true; return !a || !a.hsAt; } });
  const landing = (cs, who, app, kind, rw) => [
    { h: `Clear the ${kind}`, p: app, cmd: `${cs} APP ${rw}`, ok: () => !!(A(cs) && A(cs).app) || sn(cs).landed, wait: () => !A(cs) || A(cs).state === 'PENDING' },
    { h: 'Transfer to the Tower', p: `Once ${who} is established on it, send it to Nice Tower on 118.705: <code>${cs} HO</code>.`, cmd: `${cs} HO`, ok: () => (A(cs) && A(cs).freq === 'TWR') || sn(cs).landed, wait: () => { const a = A(cs); return !a || !a.app; } },
    { h: 'Clear to land', p: `Type <code>${cs} CTL</code>, before four miles.`, cmd: `${cs} CTL`, ok: () => !!(A(cs) && A(cs).ctl) || sn(cs).landed }
  ];
  const heliOut = (cs, text) => [
    { h: 'Clearance and start', p: text, cmd: `${cs} CLR`, ok: () => { const a = A(cs); return !a || a.clrd || a.airborne; }, wait: () => need(cs, /clearance/) },
    { h: 'Air taxi to Mike Echo', p: `There is no taxiway for wheels here: helicopters move in a low hover, one way along the lane, from the landing pad towards the take-off pad. When its rotors are running, press <b>ME Mike Echo</b> in its panel, or type <code>${cs} TAXI</code>. Mike Sierra can be chosen too: it then leaves out over the sea.`, cmd: `${cs} TAXI`, ok: () => st(cs, ...moved) || up(cs), wait: () => need(cs, /taxi/) },
    { h: 'Clear for take-off', p: `It holds short of Mike Echo. The panel shows whether the pad is clear: <code>${cs} CTO</code>.`, cmd: `${cs} CTO`, ok: () => { const a = A(cs); return !a || a.cto || a.airborne; }, wait: () => need(cs, /departure|Lined/) }
  ];
  const heliIn = (cs, join, app) => [
    { h: 'Clear it to join', p: join, cmd: `${cs} JOIN`, ok: () => { const a = A(cs); return !!a && (a.h.join || a.ground); }, wait: () => !(A(cs) && A(cs).need) },
    { h: 'Clear the approach', p: app, cmd: `${cs} APP`, ok: () => { const a = A(cs); return !!a && (!!a.h.app || !!a.h.fin || a.ground); }, wait: () => { const a = A(cs); return !a || !a.h.join; } },
    { h: 'Clear to land', p: `Helicopters stay on 122.380 all the way in, so there is no transfer. When it reports the pad in sight: <code>${cs} CTL</code>. Without a clearance it turns away towards the sea and comes round again.`, cmd: `${cs} CTL`, ok: () => { const a = A(cs); return !!a && (a.ctl || a.ground); }, wait: () => need(cs, /landing/) },
    { h: 'Air taxi to its stand', p: `Clear of the pad it asks for its stand: <code>${cs} TAXI</code>. No helicopter may move on the stand next to one that is moving.`, cmd: `${cs} TAXI`, ok: () => { const a = A(cs); return !!sn(cs).onstand || !!a && ['TAXI', 'ONSPOT', 'PARKED'].includes(a.state); }, wait: () => need(cs, /taxi/) }
  ];
  return {
    ncdep: [
      { h: 'Give the clearance', p: 'AFR7303, an A321 on stand 54A by Terminal 2, is going to Paris. Nice lands on 04L, next to the terminals, and departs from 04R, by the sea. When it calls, press <b>Clearance</b> or type <code>AFR7303 CLR</code>: that reads out the BADOD departure, the first level and the squawk.', cmd: 'AFR7303 CLR', ok: () => { const a = A('AFR7303'); return !!a && (a.clrd || a.pushed || /start-up/i.test(a.need || '') || a.state !== 'PARKED'); }, wait: () => need('AFR7303', /clearance/i) },
      { h: 'Start-up and push', p: 'Select AFR7303 and press <b>Push</b>, or type <code>AFR7303 PUSH</code>.', cmd: 'AFR7303 PUSH', ok: () => !!(A('AFR7303') && A('AFR7303').pushed) || st('AFR7303', ...moved), wait: () => need('AFR7303', /start-up/i) },
      { h: 'Taxi to W3', p: 'W3 is the holding point for the full length of 04R. Type <code>AFR7303 TAXI</code> when it reports ready.', cmd: 'AFR7303 TAXI', ok: () => st('AFR7303', ...moved) || up('AFR7303'), wait: () => { const a = A('AFR7303'); return !a || !a.need; } },
      cross('AFR7303', ' Alfa 1 is hot spot HS1.'),
      { h: 'Line up and clear for take-off', p: 'At W3: <code>AFR7303 LU</code>, then <code>AFR7303 CTO</code>. A landing on 04L doesn’t stop a take-off on 04R.', cmd: ['AFR7303 LU', 'AFR7303 CTO'], ok: () => st('AFR7303', 'TAKEOFF') || up('AFR7303') || sn('AFR7303').takeoff, wait: () => !st('AFR7303', 'HOLDPT', ...rolling) },
      { h: 'Transfer to Departure', p: 'Its SID turns right over the bay before it goes north. Once it is airborne: <code>AFR7303 HO</code>.', cmd: 'AFR7303 HO', ok: () => (A('AFR7303') && A('AFR7303').freq === 'RAD') || sn('AFR7303').exit }
    ],
    ncarr: [
      { h: 'Take the check-in', p: 'EJU4861, an A320 from Paris, checks in for the MUS hold, west of the field.', ok: () => !!A('EJU4861') && A('EJU4861').state !== 'PENDING' },
      ...landing('EJU4861', 'the flight', 'In this weather runway 04 uses the RNP A: round the Cap d’Antibes over the water, away from the houses, then a visual turn onto final. Type <code>EJU4861 APP 04L</code>. In low cloud the same command gives the ILS.', 'curved approach', '04L'),
      { h: 'Watch it vacate', p: 'It turns off to the left, towards the terminals.', ok: () => sn('EJU4861').landed && !!A('EJU4861') && !A('EJU4861').onRwy },
      taxiInStep('EJU4861', 'Press <b>Taxi to stand</b> or type <code>EJU4861 TAXI</code>.')
    ],
    ncwest: [
      { h: 'Runway 22', p: 'The wind has gone round to the south-west, so everything turns about: land 22R, depart 22L. ITY344 is coming from Rome.', ok: () => !!A('ITY344') && A('ITY344').state !== 'PENDING' },
      ...landing('ITY344', 'the flight', 'The hills behind the city rule out a straight final. The RNP D comes along the coast past the Cap Ferrat, and the last turn onto 22R is flown by eye: <code>ITY344 APP 22R</code>.', 'approach past the Cap Ferrat', '22R'),
      { h: 'Watch it vacate', p: 'It turns off to the right, towards the terminals.', ok: () => sn('ITY344').landed && !!A('ITY344') && !A('ITY344').onRwy },
      taxiInStep('ITY344', 'Press <b>Taxi to stand</b> or type <code>ITY344 TAXI</code>.')
    ],
    nchdep: [
      { h: 'The Monaco shuttle', p: 'BLE5115, a Blade shuttle, is on the heliport south of the runways with six on board. Press <b>Helicopters</b> at the top for the desk with every helicopter flight.', ok: () => { const a = A('BLE5115'); return !a || !!a.need || a.clrd; } },
      ...heliOut('BLE5115', 'Press <b>Clearance and start</b>, or type <code>BLE5115 CLR</code>. It leaves by Kopter Echo One: along the coast at 500 feet, but 300 feet until PE, under the airliners.'),
      { h: 'Send it to Monaco', p: 'It keeps your frequency until it nears Monaco, then asks to leave: <code>BLE5115 HO</code>.', cmd: 'BLE5115 HO', ok: () => { const a = A('BLE5115'); return !a || a.handed; }, wait: () => need('BLE5115', /transfer/) }
    ],
    ncharr: [
      { h: 'An inbound from Monaco', p: 'HSU1030, a Héli Sécurité shuttle, calls just after leaving Monaco. It must not enter the control zone without your clearance.', ok: () => { const a = A('HSU1030'); return !!a && (a.need === 'Request joining' || a.h.join || a.airborne && a.state !== 'PRE'); } },
      ...heliIn('HSU1030', 'Type <code>HSU1030 JOIN</code>. Kopter Echo One brings it along the coast by EA to TE, where it circles until you clear it further.', '<code>HSU1030 APP</code> clears it on past PX and HS to Mike Sierra, the landing pad with runway 04 in use. With 22 it would be Mike Echo. Its panel offers both pads by name: <code>HSU1030 APP ME</code> would bring it in to Mike Echo from the sea instead.')
    ],
    ncmix: [
      { h: 'Two runways and two pads', p: 'BAW340 is on its way in, DLH1059 on stand 12A goes to Frankfurt, MCM1130 is about to leave for Monaco and HLI41 is coming from Saint-Tropez. The helicopters never touch the runways, so work the two sides at once.', ok: () => !!A('MCM1130') || !!A('HLI41') },
      { h: 'Join the helicopter from the south', p: 'HLI41 comes in by Kopter Sierra One and waits at TS: <code>HLI41 JOIN</code>.', cmd: 'HLI41 JOIN', ok: () => { const a = A('HLI41'); return !!a && (a.h.join || a.ground); }, wait: () => !(A('HLI41') && A('HLI41').need) },
      { h: 'Start the shuttle and the airliner', p: '<code>MCM1130 CLR</code>, and <code>DLH1059 PUSH</code> when it calls: that gives its clearance as well.', get cmd(){ const a = A('MCM1130'); return a && !a.clrd ? 'MCM1130 CLR' : 'DLH1059 PUSH'; }, ok: () => { const a = A('MCM1130'), b = A('DLH1059'); return (!a || a.clrd || a.airborne) && (!b || b.pushed || b.state !== 'PARKED'); }, wait: () => { const a = A('MCM1130'), b = A('DLH1059'); return !(a && a.need && !a.clrd) && !(b && b.need); } },
      { h: 'Get the shuttle away', p: '<code>MCM1130 TAXI</code>, then <code>MCM1130 CTO</code> from Mike Echo.', get cmd(){ const a = A('MCM1130'); return a && a.state === 'PARKED' ? 'MCM1130 TAXI' : 'MCM1130 CTO'; }, ok: () => up('MCM1130'), wait: () => need('MCM1130', /taxi|departure|Lined/) },
      { h: 'Land HLI41 on Mike Sierra', p: '<code>HLI41 APP</code>, then <code>HLI41 CTL</code> when it has the pad in sight.', get cmd(){ const a = A('HLI41'); return a && !a.h.app && !a.h.fin ? 'HLI41 APP' : 'HLI41 CTL'; }, ok: () => { const a = A('HLI41'); return !!sn('HLI41').landed || !!a && a.ground; }, wait: () => { const a = A('HLI41'); return !a || !a.h.join || need('HLI41', /approach|landing/); } },
      { h: 'Send the shuttle on', p: 'Near Monaco MCM1130 asks to leave: <code>MCM1130 HO</code>.', cmd: 'MCM1130 HO', ok: () => { const a = A('MCM1130'); return !a || a.handed; }, wait: () => need('MCM1130', /transfer/) },
      { h: 'Land BAW340', p: '<code>BAW340 APP 04L</code>, then <code>BAW340 HO CTL</code>.', get cmd(){ const a = A('BAW340'); return a && !a.app ? 'BAW340 APP 04L' : 'BAW340 HO CTL'; }, ok: () => !!(A('BAW340') && A('BAW340').ctl) || sn('BAW340').landed, wait: () => !A('BAW340') || A('BAW340').state === 'PENDING' },
      { h: 'Taxi DLH1059', p: '<code>DLH1059 TAXI</code> to W3.', cmd: 'DLH1059 TAXI', ok: () => st('DLH1059', ...moved) || up('DLH1059'), wait: () => { const a = A('DLH1059'); return !a || !a.need; } },
      cross('DLH1059', ' If BAW340 is inside about four miles, wait until it has gone past.'),
      { h: 'Depart DLH1059', p: '<code>DLH1059 CTO</code> at W3.', cmd: 'DLH1059 CTO', ok: () => up('DLH1059') || !!sn('DLH1059').takeoff, wait: () => !st('DLH1059', 'HOLDPT', 'LINEDUP') }
    ]
  };
})());
