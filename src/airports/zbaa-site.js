// ═════════════════════════ Beijing Capital (ZBAA): Academy guided exercises ═════════════════════════
// The three exercises of the Beijing endorsement (schedules in zbaa.js EXERCISES, keys qdep, qarr, qmix), in the north
// flow: land 36L, 36R and 01, depart 36L and 36R.
const zbaaTaxiIn = (cs, more) => taxiInStep(cs, `Clear of the runway it stops and asks for taxi. Press <b>Taxi to stand</b> or type <code>${cs} TAXI</code>. If its route crosses a runway it stops at the holding position: clear it across with <code>${cs} CROSS</code> when nothing is rolling there.${more || ''}`);
Object.assign(COACH, {
  qdep: [
    { h: 'Wait for the start-up call', p: 'CCA1501, an Air China A330 at Terminal 3, is going to Shanghai. In a moment the crew calls for start-up and push back.', ok: () => !!(A('CCA1501') && A('CCA1501').need) || st('CCA1501','PUSH','READY','TAXI') },
    { h: 'Clearance, start-up and push', p: 'Select CCA1501 and press <b>Push</b>, or type <code>CCA1501 PUSH</code>. The clearance names its departure, runway and initial climb.', cmd: 'CCA1501 PUSH', ok: () => !!(A('CCA1501') && A('CCA1501').pushed) || st('CCA1501','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('CCA1501').airborne },
    { h: 'Taxi to the holding point', p: 'When the crew reports ready, press <b>Taxi…</b> to see the routings on the scope, or type <code>CCA1501 TAXI</code> for the recommended one. It stops at any runway it has to cross (clear it with <code>CCA1501 CROSS</code>) and at its holding point.', cmd: 'CCA1501 TAXI', ok: () => st('CCA1501','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('CCA1501').airborne },
    { h: 'Line up and wait', p: 'At the holding point type <code>CCA1501 LU</code>.', cmd: 'CCA1501 LU', ok: () => st('CCA1501','LINEUP','LINEDUP','TAKEOFF') || sn('CCA1501').airborne, wait: () => !st('CCA1501','HOLDPT') },
    { h: 'Clear for take-off', p: 'Type <code>CCA1501 CTO</code>.', cmd: 'CCA1501 CTO', ok: () => sn('CCA1501').takeoff || sn('CCA1501').airborne },
    { h: 'Transfer to Departure', p: 'Once airborne, send it on with <code>CCA1501 HO</code>.', cmd: 'CCA1501 HO', ok: () => (A('CCA1501') && A('CCA1501').freq === 'RAD') || sn('CCA1501').exit }
  ],
  qarr: [
    { h: 'Two arrivals, two runways', p: 'CCA934 arrives from Shanghai in the south-east and CHH7605 from Chengdu in the south-west. Each lands on the side its arrival route serves: 01 in the east, 36L in the west. Clear the first: <code>CCA934 APP</code>.', cmd: 'CCA934 APP', ok: () => !!(A('CCA934') && A('CCA934').app) || sn('CCA934').landed },
    { h: 'Clear the second ILS', p: 'Now <code>CHH7605 APP</code>. The approaches are independent: the runways are about 4 km apart.', cmd: 'CHH7605 APP', ok: () => !!(A('CHH7605') && A('CHH7605').app) || sn('CHH7605').landed },
    { h: 'Tower and landing clearances', p: 'When each is established, send it to the Tower and clear it to land: <code>CCA934 HO CTL</code> and <code>CHH7605 HO CTL</code>.', cmd: ['CCA934 HO CTL', 'CHH7605 HO CTL'], ok: () => ['CCA934','CHH7605'].every(c => !!(A(c) && A(c).ctl) || sn(c).landed) },
    zbaaTaxiIn('CCA934'),
    zbaaTaxiIn('CHH7605')
  ],
  qmix: [
    { h: 'Six streams', p: 'CCA1858 from Shanghai and CCA4114 from Chengdu are arriving; CCA1301 to Shenzhen and CHH7801 to Guangzhou are departing. Start with the arrivals: <code>CCA1858 APP</code> and <code>CCA4114 APP</code>.', cmd: ['CCA1858 APP', 'CCA4114 APP'], ok: () => ['CCA1858','CCA4114'].every(c => !!(A(c) && A(c).app) || sn(c).landed) },
    { h: 'Push both departures', p: 'When they call: <code>CCA1301 PUSH</code> and <code>CHH7801 PUSH</code>.', cmd: ['CCA1301 PUSH', 'CHH7801 PUSH'], ok: () => ['CCA1301','CHH7801'].every(c => !!(A(c) && A(c).pushed) || st(c,'TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn(c).airborne), wait: () => !['CCA1301','CHH7801'].some(c => A(c) && A(c).need) },
    { h: 'Taxi to the runways', p: '<code>CCA1301 TAXI</code> and <code>CHH7801 TAXI</code>. Clear any runway crossing with <code>CROSS</code>.', cmd: ['CCA1301 TAXI', 'CHH7801 TAXI'], ok: () => ['CCA1301','CHH7801'].every(c => st(c,'TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn(c).airborne), wait: () => !['CCA1301','CHH7801'].some(c => st(c,'READY')) },
    { h: 'Take-offs', p: 'Line up and clear each when ready: <code>CCA1301 CTO</code>, <code>CHH7801 CTO</code>.', cmd: ['CCA1301 CTO', 'CHH7801 CTO'], ok: () => ['CCA1301','CHH7801'].every(c => sn(c).takeoff || sn(c).airborne), wait: () => !['CCA1301','CHH7801'].some(c => st(c,'HOLDPT','LINEDUP')) },
    { h: 'Land the arrivals', p: '<code>CCA1858 HO CTL</code> and <code>CCA4114 HO CTL</code>.', cmd: ['CCA1858 HO CTL', 'CCA4114 HO CTL'], ok: () => ['CCA1858','CCA4114'].every(c => !!(A(c) && A(c).ctl) || sn(c).landed) },
    zbaaTaxiIn('CCA1858'),
    zbaaTaxiIn('CCA4114')
  ]
});
