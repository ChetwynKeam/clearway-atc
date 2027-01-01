// ═════════════════════════ Lisbon (LPPT): Academy guided exercises ═════════════════════════
// The six exercises of the Portela endorsement (schedules in lppt.js EXERCISES, keys lidep, liarr, lisouth, linose, lifog, lirush): a departure
// from Delivery to its SID, the point merge, runway 20 with a heavy to S4, out of stand 702 forwards, fog, and the morning rush on one runway.
Object.assign(COACH, (() => {
  const up = cs => { const a = A(cs); return !a && !!sn(cs).airborne || !!a && a.airborne; }, rolling = ['LINEUP', 'LINEDUP', 'TAKEOFF'], moved = ['TAXI', 'HOLDPT', ...rolling];
  const need = (cs, re) => { const a = A(cs); return !a || !re.test(a.need || ''); };
  const there = cs => () => !!A(cs) && A(cs).state !== 'PENDING';
  const clr = (cs, p) => ({ h: `Clear ${cs}`, p, cmd: `${cs} CLR`, ok: () => { const a = A(cs); return !!a && (a.clrd || a.pushed || /start-up/i.test(a.need || '') || a.state !== 'PARKED') || up(cs); }, wait: () => need(cs, /clearance/i) });
  const push = (cs, p) => ({ h: 'Start-up and push', p, cmd: `${cs} PUSH`, ok: () => !!(A(cs) && A(cs).pushed) || st(cs, ...moved) || up(cs), wait: () => need(cs, /start-up|push/i) });
  const taxi = (cs, h, p) => ({ h, p, cmd: `${cs} TAXI`, ok: () => st(cs, ...moved) || up(cs), wait: () => need(cs, /taxi/i) });
  const go = (cs, h, p) => ({ h, p, get cmd(){ return st(cs, 'HOLDPT') ? `${cs} LU` : `${cs} CTO`; }, ok: () => st(cs, 'TAKEOFF') || up(cs) || !!sn(cs).takeoff, wait: () => !st(cs, 'HOLDPT', ...rolling) });
  const off = (cs, p) => ({ h: 'Transfer to Approach', p, cmd: `${cs} HO`, ok: () => { const a = A(cs); return !a || a.handed || a.freq === 'RAD' || !!sn(cs).exit; }, wait: () => !up(cs) });
  const ils = (cs, rw, p) => ({ h: `Clear ${cs} for the ILS`, p, cmd: `${cs} APP ${rw}`, ok: () => !!(A(cs) && A(cs).app) || sn(cs).landed, wait: () => !A(cs) || A(cs).state === 'PENDING' });
  const twr = cs => ({ h: 'Transfer to the Tower', p: `Once it is established, send it to Lisboa Tower on 118.105: <code>${cs} HO</code>.`, cmd: `${cs} HO`, ok: () => (A(cs) && A(cs).freq === 'TWR') || sn(cs).landed, wait: () => { const a = A(cs); return !a || !a.app; } });
  const ctl = (cs, p) => ({ h: `Clear ${cs} to land`, p, cmd: `${cs} CTL`, ok: () => !!(A(cs) && A(cs).ctl) || sn(cs).landed });
  const merge = (cs, fix, p) => ({ h: 'Turn it off the arc', p, cmd: [`${cs} DCT ${fix}`, `${cs} A40`], ok: () => { const a = A(cs); return !!a && (!!a.app || !!a.route && a.route[0] === fix) || sn(cs).landed; }, wait: () => !A(cs) || A(cs).state === 'PENDING' });
  return {
    lidep: [
      clr('TAP438', 'TAP438, an A320neo on stand 115, is going to Paris Orly and calls Lisboa Delivery. Press <b>Clearance</b> or type <code>TAP438 CLR</code>: that reads out its departure, the first level and the squawk.'),
      push('TAP438', 'It calls Ground for its start-up. Press <b>Push</b>, or type <code>TAP438 PUSH</code>.'),
      taxi('TAP438', 'Taxi to M5', 'The wind is from the north, so runway 02 is in use. Aircraft from the piers come along M4 to M5, the full length; those coming down U1 and N1 use N2, 76 metres further on. Type <code>TAP438 TAXI</code>.'),
      go('TAP438', 'Line up and clear for take-off', 'At the holding point: <code>TAP438 LU</code>, then <code>TAP438 CTO</code>. One runway serves every landing and every take-off here, so look at the approach first.'),
      off('TAP438', 'It flies straight out over the city’s northern suburbs before turning on course. Once it is airborne: <code>TAP438 HO</code>.')
    ],
    liarr: [
      { h: 'An arrival for the arc', p: 'TAP1023, from Madrid, checks in from the east. Its STAR leads to an arc that keeps the same distance from PESEX all the way round, flown level: flight level 70 on the eastern side, flight level 80 on the western.', ok: there('TAP1023') },
      merge('TAP1023', 'PESEX', 'Send it to the merge point when the gap ahead is right. Nobody is ahead, so go now: <code>TAP1023 DCT PESEX</code>, and down to 4,000 feet: <code>TAP1023 A40</code>.'),
      ils('TAP1023', '02', 'From PESEX it turns in over the Tagus to the ILS 02: <code>TAP1023 APP 02</code>.'),
      twr('TAP1023'),
      ctl('TAP1023', 'It comes in low over the city: <code>TAP1023 CTL</code> before three miles.'),
      { h: 'Watch it vacate at H4', p: 'Landings on 02 are expected to leave by H4, a rapid exit 1,790 metres past the threshold, without stopping on it.', ok: () => sn('TAP1023').landed && !!A('TAP1023') && !A('TAP1023').onRwy },
      taxiInStep('TAP1023', 'Press <b>Taxi to stand</b> or type <code>TAP1023 TAXI</code>.')
    ],
    lisouth: [
      clr('TAP1906', 'The wind has gone round to the south-west: runway 20. TAP1906, an Embraer on stand 502, is going to Faro: <code>TAP1906 CLR</code>.'),
      push('TAP1906', '<code>TAP1906 PUSH</code> when it calls Ground.'),
      clr('TAP103', 'TAP103, an A330neo on stand 144, is going to Belo Horizonte: <code>TAP103 CLR</code>.'),
      push('TAP103', '<code>TAP103 PUSH</code>.'),
      taxi('TAP1906', 'The Embraer to U5', 'From U5 there are 2,412 metres left, which is enough for everything but the heavy jets, and nobody has to cross the runway: <code>TAP1906 TAXI</code>.'),
      taxi('TAP103', 'The heavy to S4', 'A heavy needs the full length, and that starts at S4, on the far side of the runway: <code>TAP103 TAXI</code>.'),
      go('TAP1906', 'Send the Embraer', '<code>TAP1906 LU</code>, then <code>TAP1906 CTO</code>.'),
      { h: 'Cross TAP103', p: 'Ground never clears anyone across here: the crossing belongs to the Tower. With the runway empty: <code>TAP103 CROSS</code>.', cmd: 'TAP103 CROSS', ok: () => st('TAP103', 'HOLDPT', ...rolling) || up('TAP103') || (seen.TAP103x ||= !!(A('TAP103') && /Holding short/.test(A('TAP103').need || ''))) && need('TAP103', /Holding short/), wait: () => need('TAP103', /Holding short/) },
      go('TAP103', 'Send the A330', 'At S4: <code>TAP103 LU</code>, then <code>TAP103 CTO</code>, with its wake in mind for whoever goes next.')
    ],
    linose: [
      clr('TAP1937', 'Stands 701, 702 and 703 are parked nose-out. TAP1937, an Embraer on 702, is going to Porto: <code>TAP1937 CLR</code>.'),
      { h: 'No tug', p: 'It leaves forwards under its own power, onto taxiway D. Press <b>Start &amp; taxi out</b> or type <code>TAP1937 TAXI</code>.', cmd: 'TAP1937 TAXI', ok: () => st('TAP1937', ...moved) || up('TAP1937'), wait: () => need('TAP1937', /start-up|taxi/i) },
      { h: 'TAP1948 is on its way', p: 'The shuttle from Porto is coming down the coast. Send it to the merge point: <code>TAP1948 DCT PESEX</code>, <code>TAP1948 A40</code>.', cmd: ['TAP1948 DCT PESEX', 'TAP1948 A40'], ok: () => { const a = A('TAP1948'); return !!a && (!!a.app || !!a.route && a.route[0] === 'PESEX') || sn('TAP1948').landed; }, wait: () => !A('TAP1948') || A('TAP1948').state === 'PENDING' },
      ils('TAP1948', '02', '<code>TAP1948 APP 02</code>.'),
      go('TAP1937', 'Get TAP1937 away', 'It should be at N2 well before TAP1948 is close: <code>TAP1937 LU</code>, then <code>TAP1937 CTO</code>.'),
      twr('TAP1948'),
      ctl('TAP1948', '<code>TAP1948 CTL</code>.')
    ],
    lifog: [
      { h: 'Low visibility procedures', p: 'Fog has come up from the Tagus and the runway visual range is 300 metres. Both ends have a CAT III ILS, so arrivals go on, further apart. Departures stop at the CAT II/III holding points, further back from the runway.', ok: () => !!A('DLH1166') || !!A('TAP1334') },
      clr('TAP1334', 'TAP1334 on stand 124 is going to Heathrow: <code>TAP1334 CLR</code>.'),
      merge('DLH1166', 'PESEX', 'DLH1166 from Frankfurt: <code>DLH1166 DCT PESEX</code>, <code>DLH1166 A40</code>.'),
      push('TAP1334', '<code>TAP1334 PUSH</code>.'),
      ils('DLH1166', '02', '<code>DLH1166 APP 02</code>: it flies a CAT III approach and lands by itself.'),
      taxi('TAP1334', 'Taxi to M5', '<code>TAP1334 TAXI</code>. It stops at the outer line, the one drawn like a ladder, so that it stays out of the ILS beam.'),
      twr('DLH1166'),
      ctl('DLH1166', 'In fog, clear it early and keep the runway empty: <code>DLH1166 CTL</code>.'),
      go('TAP1334', 'Then the departure', 'Once DLH1166 is clear of the runway: <code>TAP1334 LU</code>, then <code>TAP1334 CTO</code>.')
    ],
    lirush: [
      clr('TAP762', 'Seven in the morning: the long-haul flights from Brazil are landing and the first European wave wants to leave. TAP762 to Oslo: <code>TAP762 CLR</code>.'),
      merge('TAP82', 'PESEX', 'TAP82, the overnight from São Paulo, is first in: <code>TAP82 DCT PESEX</code>, <code>TAP82 A40</code>.'),
      push('TAP762', '<code>TAP762 PUSH</code>.'),
      clr('VLG8467', 'VLG8467 to Barcelona: <code>VLG8467 CLR</code>.'),
      ils('TAP82', '02', '<code>TAP82 APP 02</code>.'),
      push('VLG8467', '<code>VLG8467 PUSH</code>.'),
      taxi('TAP762', 'TAP762 to M5', '<code>TAP762 TAXI</code>.'),
      merge('RYR2094', 'PESEX', 'RYR2094 follows a heavy, so leave it at least five miles behind: <code>RYR2094 DCT PESEX</code>, <code>RYR2094 A40</code> when TAP82 is that far ahead.'),
      taxi('VLG8467', 'VLG8467 to N2', 'The two queues don’t cross: M4 feeds M5, U1 and N1 feed N2. <code>VLG8467 TAXI</code>.'),
      twr('TAP82'),
      ctl('TAP82', '<code>TAP82 CTL</code>.'),
      ils('RYR2094', '02', '<code>RYR2094 APP 02</code>.'),
      go('TAP762', 'One in the gap', 'As soon as TAP82 is off the runway, if RYR2094 is still outside about four miles: <code>TAP762 LU</code>, <code>TAP762 CTO</code>.'),
      twr('RYR2094'),
      ctl('RYR2094', '<code>RYR2094 CTL</code>.'),
      go('VLG8467', 'And the next', 'After the landing: <code>VLG8467 LU</code>, <code>VLG8467 CTO</code>.'),
      { h: 'AFR1125 to finish', p: 'Clear it, push it and taxi it: <code>AFR1125 CLR</code>, <code>PUSH</code>, <code>TAXI</code>.', get cmd(){ const a = A('AFR1125'); return !a || !a.clrd ? 'AFR1125 CLR' : !a.pushed ? 'AFR1125 PUSH' : 'AFR1125 TAXI'; }, ok: () => st('AFR1125', ...moved) || up('AFR1125'), wait: () => { const a = A('AFR1125'); return !a || !a.need; } }
    ]
  };
})());
