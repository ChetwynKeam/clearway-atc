// ═════════════════════════ Paris Charles de Gaulle (LFPG): Academy guided exercises ═════════════════════════
// The three exercises of the De Gaulle endorsement (schedules in lfpg.js EXERCISES, keys pdep, parr, pmix). The west flow:
// land 26L and 27R (the outer runways), depart 26R and 27L (the inner ones). Arrivals cross a departure runway to reach the
// terminals.
const lfpgTaxiIn = (cs, more) => taxiInStep(cs, `Clear of the runway it stops and asks for taxi. Press <b>Taxi to stand</b> or type <code>${cs} TAXI</code>. Its route crosses the inner runway: it stops at the holding position. Clear it across with <code>${cs} CROSS</code> when nothing is rolling there.${more || ''}`);
Object.assign(COACH, {
  pdep: [
    { h: 'Wait for the start-up call', p: 'AFR1180, an Air France A320 at Terminal 2F, is going to London. In a moment the crew calls for start-up and push back.', ok: () => !!(A('AFR1180') && A('AFR1180').need) || st('AFR1180','PUSH','READY','TAXI') },
    { h: 'Clearance, start-up and push', p: 'Select AFR1180 and press <b>Push</b>, or type <code>AFR1180 PUSH</code>. It takes the Opale departure off 26R, climbing to flight level 100.', cmd: 'AFR1180 PUSH', ok: () => !!(A('AFR1180') && A('AFR1180').pushed) || st('AFR1180','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('AFR1180').airborne },
    { h: 'Taxi to the holding point', p: 'When the crew reports ready, press <b>Taxi…</b> to see the routings on the scope, or type <code>AFR1180 TAXI</code> for the recommended one. It stops at the runway holding position.', cmd: 'AFR1180 TAXI', ok: () => st('AFR1180','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('AFR1180').airborne },
    { h: 'Line up and wait', p: 'Type <code>AFR1180 LU</code>. Check nothing is crossing the runway ahead of it first.', cmd: 'AFR1180 LU', ok: () => st('AFR1180','LINEUP','LINEDUP','TAKEOFF') || sn('AFR1180').airborne, wait: () => !st('AFR1180','HOLDPT') },
    { h: 'Clear for take-off', p: 'Type <code>AFR1180 CTO</code>. It climbs straight out past PG264 and PG265 and turns north for Beauvais.', cmd: 'AFR1180 CTO', ok: () => sn('AFR1180').takeoff || sn('AFR1180').airborne },
    { h: 'Transfer to Departure', p: 'Once airborne, send it on with <code>AFR1180 HO</code>.', cmd: 'AFR1180 HO', ok: () => (A('AFR1180') && A('AFR1180').freq === 'RAD') || sn('AFR1180').exit }
  ],
  parr: [
    { h: 'Two arrivals, two runways', p: 'AFR1249 from Barcelona arrives from the south and BAW314 from London from the north-west. Southern arrivals land on 26L, northern ones on 27R. Clear the first: <code>AFR1249 APP</code>.', cmd: 'AFR1249 APP', ok: () => !!(A('AFR1249') && A('AFR1249').app) || sn('AFR1249').landed },
    { h: 'Clear the second ILS', p: 'Now <code>BAW314 APP</code>. The two approaches are independent: the runways are 3 km apart and the streams join 1,000 ft apart.', cmd: 'BAW314 APP', ok: () => !!(A('BAW314') && A('BAW314').app) || sn('BAW314').landed },
    { h: 'Tower and landing clearances', p: 'When each is established, send it to the Tower and clear it to land: <code>AFR1249 HO CTL</code> and <code>BAW314 HO CTL</code>.', cmd: ['AFR1249 HO CTL', 'BAW314 HO CTL'], ok: () => ['AFR1249','BAW314'].every(c => !!(A(c) && A(c).ctl) || sn(c).landed) },
    lfpgTaxiIn('AFR1249', ' Air France parks at Terminal 2.'),
    lfpgTaxiIn('BAW314')
  ],
  pmix: [
    { h: 'Four runways at once', p: 'AFR7309 from Nice (26L) and DLH1026 from Frankfurt (27R) are arriving; AFR1440 at Terminal 2F and UAL58 at Terminal 1 are departing off 26R and 27L. Start with the arrivals: <code>AFR7309 APP</code> and <code>DLH1026 APP</code>.', cmd: ['AFR7309 APP', 'DLH1026 APP'], ok: () => ['AFR7309','DLH1026'].every(c => !!(A(c) && A(c).app) || sn(c).landed) },
    { h: 'Push both departures', p: 'When they call: <code>AFR1440 PUSH</code> and <code>UAL58 PUSH</code>.', cmd: ['AFR1440 PUSH', 'UAL58 PUSH'], ok: () => ['AFR1440','UAL58'].every(c => !!(A(c) && A(c).pushed) || st(c,'TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn(c).airborne), wait: () => !['AFR1440','UAL58'].some(c => A(c) && A(c).need) },
    { h: 'Taxi to the runways', p: '<code>AFR1440 TAXI</code> and <code>UAL58 TAXI</code>.', cmd: ['AFR1440 TAXI', 'UAL58 TAXI'], ok: () => ['AFR1440','UAL58'].every(c => st(c,'TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn(c).airborne), wait: () => !['AFR1440','UAL58'].some(c => st(c,'READY')) },
    { h: 'Take-offs', p: 'Line up and clear each when ready: <code>AFR1440 CTO</code>, <code>UAL58 CTO</code>. The departure runways are not the landing runways, but taxiing arrivals cross them.', cmd: ['AFR1440 CTO', 'UAL58 CTO'], ok: () => ['AFR1440','UAL58'].every(c => sn(c).takeoff || sn(c).airborne), wait: () => !['AFR1440','UAL58'].some(c => st(c,'HOLDPT','LINEDUP')) },
    { h: 'Land the arrivals', p: '<code>AFR7309 HO CTL</code> and <code>DLH1026 HO CTL</code>.', cmd: ['AFR7309 HO CTL', 'DLH1026 HO CTL'], ok: () => ['AFR7309','DLH1026'].every(c => !!(A(c) && A(c).ctl) || sn(c).landed) },
    lfpgTaxiIn('AFR7309'),
    lfpgTaxiIn('DLH1026', ' Lufthansa parks at Terminal 1.')
  ]
});
