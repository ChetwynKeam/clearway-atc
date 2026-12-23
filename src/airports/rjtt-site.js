// ═════════════════════════ Tokyo Haneda (RJTT): Academy guided exercises ═════════════════════════
// The three exercises of the Haneda endorsement (schedules in rjtt.js EXERCISES, keys dep, arr, mix; here jdep, jarr, jmix), in the
// north wind flow: arrivals land 34L and 34R, departures leave from 05 and 34R.
Object.assign(COACH, {
  jdep: [
    { h: 'Wait for the call', p: 'JAL313, a JAL A350 at Terminal 1, is going to Fukuoka. In the north wind flow departures to the west and south leave from runway 05. In a moment the crew calls, ready to push.', ok: () => !!(A('JAL313') && A('JAL313').need) || st('JAL313','PUSH','READY','TAXI') },
    { h: 'Clearance and push back', p: 'Select JAL313 and press <b>Push</b>, or type <code>JAL313 PUSH</code>. It gets its IFR clearance with the RNAV departure and squawk, and the approval to push.', cmd: 'JAL313 PUSH', ok: () => !!(A('JAL313') && A('JAL313').pushed) || st('JAL313','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('JAL313').airborne },
    { h: 'Taxi to runway 05', p: 'When the crew reports ready, press <b>Taxi…</b> and pick a routing, or type <code>JAL313 TAXI</code> for the recommended one. Runway 05 departures enter at Delta 1 or Delta 2. If it stops short of a runway on the way, clear it across with <code>JAL313 CROSS</code>.', cmd: 'JAL313 TAXI', ok: () => st('JAL313','TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn('JAL313').airborne, wait: () => { const a = A('JAL313'); return !a || a.state !== 'READY'; } },
    { h: 'Line up and wait', p: 'When JAL313 is holding short of 05, type <code>JAL313 LU</code>.', cmd: 'JAL313 LU', ok: () => st('JAL313','LINEUP','LINEDUP','TAKEOFF') || sn('JAL313').airborne, wait: () => !st('JAL313','HOLDPT') },
    { h: 'Clear for take-off', p: 'Type <code>JAL313 CTO</code>. The RNAV departure climbs straight ahead on the runway track before turning.', cmd: 'JAL313 CTO', ok: () => sn('JAL313').takeoff || sn('JAL313').airborne },
    { h: 'Contact Departure', p: 'Once airborne, send it to Tokyo Departure with <code>JAL313 HO</code>, then climb it when it asks and hand it on to Tokyo Control.', cmd: 'JAL313 HO', ok: () => (A('JAL313') && A('JAL313').freq === 'RAD') || sn('JAL313').exit }
  ],
  jarr: [
    { h: 'Take the check-in', p: 'JAL116 from Osaka checks in on its arrival for runway 34L, and ANA54 from Sapporo follows for 34R. Select JAL116 and clear its approach with <code>JAL116 APP</code>: it flies the rest of the arrival and joins the ILS.', cmd: 'JAL116 APP', ok: () => !!(A('JAL116') && A('JAL116').app) || sn('JAL116').landed },
    { h: 'The second final', p: 'When ANA54 calls, clear it too: <code>ANA54 APP</code>. The two parallel approaches are independent.', cmd: 'ANA54 APP', ok: () => !!(A('ANA54') && A('ANA54').app) || sn('ANA54').landed, wait: () => { const a = A('ANA54'); return !a || a.state === 'PRE'; } },
    { h: 'Contact the Tower', p: 'Once JAL116 is established, send it to Tokyo Tower with <code>JAL116 HO</code>.', cmd: 'JAL116 HO', ok: () => (A('JAL116') && A('JAL116').freq === 'TWR') || sn('JAL116').landed },
    { h: 'Clear to land', p: 'Type <code>JAL116 CTL</code>. Do the same for ANA54 when it is established: <code>ANA54 HO CTL</code>.', cmd: 'JAL116 CTL', ok: () => !!(A('JAL116') && A('JAL116').ctl) || sn('JAL116').landed },
    taxiInStep('JAL116', 'After landing it vacates and calls Ground. Press <b>Taxi to gate</b> or type <code>JAL116 TAXI</code>. If it stops short of a runway, clear it across with <code>JAL116 CROSS</code>.', 'Taxi it to the spot')
  ],
  jmix: [
    { h: 'Both sides at once', p: 'JAL628 lands 34L and ANA992 lands 34R, while ANA249 departs from 05 and JAL509 from 34R. Start with the first arrival: <code>JAL628 APP</code>.', cmd: 'JAL628 APP', ok: () => !!(A('JAL628') && A('JAL628').app) || sn('JAL628').landed },
    { h: 'Push the departures', p: 'When they call, push <code>ANA249 PUSH</code> and <code>JAL509 PUSH</code>, then taxi each when it reports ready.', cmd: ['ANA249 PUSH', 'JAL509 PUSH'], ok: () => [ 'ANA249', 'JAL509' ].every(cs => st(cs,'TAXI','HOLDPT','LINEUP','LINEDUP','TAKEOFF') || sn(cs).airborne || (A(cs) && A(cs).pushed)) },
    { h: 'Clear the second arrival', p: 'ANA992 comes in for 34R: <code>ANA992 APP</code>.', cmd: 'ANA992 APP', ok: () => !!(A('ANA992') && A('ANA992').app) || sn('ANA992').landed, wait: () => { const a = A('ANA992'); return !a || a.state === 'PRE'; } },
    { h: 'Land them and fit the departures in', p: 'Send each arrival to the Tower and clear it to land (<code>HO CTL</code>). Runway 34R takes both ANA992 and JAL509: line JAL509 up with <code>LU</code> only when the final is clear, then <code>CTO</code>. ANA249 goes from 05.', ok: () => (sn('JAL628').landed) && (sn('ANA992').landed) },
    { h: 'Finish the job', p: 'Send both departures on their way (<code>CTO</code>, then <code>HO</code>) and taxi both arrivals to their spots with <code>TAXI</code>.', ok: () => ['ANA249', 'JAL509'].every(cs => sn(cs).takeoff || sn(cs).airborne) }
  ]
});
