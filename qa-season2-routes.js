// Verified cooperative routes for all 60 Season 2 levels (replayed by qa-season2.cjs).
[
// 1. Skyward Steps
() => {
  go('fire', 15.5); until(() => feet('water') < 13.2);
  go('water', 24.5, { jump: true, feet: 13 });
  go('fire', 21.8, { jump: true, feet: 18 });
  go('water', 29, { feet: 13 }); until(() => feet('fire') < 13.2);
  go('fire', 27, { feet: 13 });
},

// 2. Twin Altars
() => {
  go('fire', 5.5); hop('fire', 1, 24); go('fire', 10.5, { feet: 16 });
  go('water', 14.5); hop('water', 1, 24); go('water', 18.5, { feet: 16 });
  until(() => plat(0).y / T < 11.5);
  go('fire', 27.5);
  go('water', 29.5);
  go('fire', 27.5);
},

// 3. Steam Launch
() => {
  go('fire', 12.5);
  springTo('fire', 9.5, 5.5, 12);
  go('fire', 3.5, { feet: 12 }); go('fire', 5.5, { feet: 12 }); // red gem & Fire lever GL
  go('water', 19.5);
  springTo('water', 22.5, 26.5, 12);
  go('water', 28.5, { feet: 12 }); go('water', 25.5, { feet: 12 }); // blue gem & Water lever GR
  go('fire', 8.3, { feet: 12 }); hop('fire', 1, 42); go('fire', 15, { feet: 9 });
  go('water', 23.7, { feet: 12 }); hop('water', -1, 42); go('water', 18, { feet: 9 });
},

// 4. Lightspan
() => {
  go('fire', 5.5);
  go('water', 26.5);
  go('water', 29.5);
  go('fire', 27.5);
},

// 5. Beltway
() => {
  go('fire', 1.5); go('fire', 3.5); // flip lever REV -> belt goes RIGHT
  pushBox('fire', 0, 7.6);
  until(() => boxAt(0).x > 22.5);
  go('fire', 22.5);
  pushBox('fire', 0, 24.5);
  until(() => plat(0).y / T < 10.5);
  go('fire', 23.2); hop('fire', 1, 32); go('fire', 28); // jump over box!
  go('water', 23.2); hop('water', 1, 32); go('water', 30); // jump over box!
},

// 6. Bouncing Cargo
() => {
  for (let i = 0; i < 400; i++) {
    if (boxAt(0).y < 14 && boxAt(0).x > 10.2) break;
    tick({ fire: { dir: boxAt(0).x < 8.4 ? 1 : 0 } });
  }
  until(() => boxAt(0).y > 12.8 && boxAt(0).y < 13.2);
  springTo('fire', 8.5, 10.8, 13);
  pushBox('fire', 0, 20.5); // holds button G6 -> opens gate!
  go('fire', 9.5, { feet: 19 }); // drop left to floor
  go('fire', 12.5); // lava red gem
  go('fire', 18.7); hop('fire', 1, 42); // hop over water pool
  go('fire', 27);
  springTo('water', 8.5, 11, 13);
  go('water', 18.5, { feet: 13 }); // collect upper blue gem!
  go('water', 23.5, { jump: true, feet: 19 }); // jump over box & drop right of water!
  go('water', 20.5); // grab water blue gem!
  go('water', 29);
},

// 7. Elemental Veil
() => {
  go('fire', 22.5);
  until(() => plat(1).y / T < 11.5);
  go('water', 26.5);
  go('water', 29);
  until(() => plat(0).y / T < 7.5);
  go('fire', 29);
},

// 8. Sanctum Gate
() => {
  go('fire', 12.5);
  springTo('fire', 9.5, 5, 15);
  go('fire', 4.5, { feet: 15 });
  springTo('water', 9.5, 15.5, 19); // spring cleanly vaults Water over lava!
  go('water', 20.5);
  springTo('water', 22.5, 26.5, 15);
  go('water', 27.5, { feet: 15 }); go('water', 25, { feet: 15 }); // blue gem + Water lever BR8
  springTo('fire', 7.5, 9.5, 9);
  go('fire', 24.5, { feet: 9 });
  go('water', 15); hop('water', -1, 44); // jump left over lava
  springTo('water', 9.5, 5, 15);
  springTo('water', 7.5, 9.5, 9);
  go('water', 27.5, { feet: 9 });
},

// 9. Spring Relay
() => {
  go('fire', 10);
  go('fire', 14.5); // hold Fire button SPW -> powers Water's spring at x=25
  go('water', 7.4); hop('water', 1, 44); // hop over lava
  go('water', 20.5); // blue gem in water
  springTo('water', 26.5, 24, 12);
  go('water', 22.8, { feet: 12 }); // blue gem & flip Water lever SPF cleanly!
  springTo('fire', 4.5, 7, 12);
  springTo('fire', 8.5, 15, 8);
  springTo('water', 21.5, 18, 8);
},

// 10. Reverse Cargo
() => {
  go('fire', 6.5);
  go('water', 4.5); hop('water', 1, 44); // hop over lava
  go('water', 15.5); // flip lever B10 -> belt moves RIGHT
  go('water', 21.5); // blue gem in water
  springTo('fire', 1.5, 6.5, 13); // land right of box x=4, then hop left over box!
  go('fire', 3.2, { jump: true, feet: 13 });
  pushBox('fire', 0, 9.6); // push box onto belt -> carries across & drops onto button G10!
  go('fire', 12.5, { feet: 13 }); // upper red gem
  until(() => boxAt(0).x > 22.8 && boxAt(0).y > 18.5);
  go('fire', 26, { feet: 19 });
  go('water', 8.6); hop('water', -1, 44);
  springTo('water', 1.5, 6.5, 13);
  go('water', 17.5, { feet: 13 });
  go('water', 29, { feet: 19 });
},

// 11. Shatter Span
() => {
  go('fire', 5.6); go('water', 18.5);
  go('fire', 27.5); springTo('water', 29.5, 25.5, 10); go('water', 24, { feet: 10 });
},

// 12. Weight of Gold
() => {
  go('fire', 7.5); // red gem in lava
  go('water', 5); hop('water', 1, 28); // hop over lava
  go('water', 22.5); // blue gem in water
  go('water', 14.5); // hold button B12 -> upper bridge solid
  springTo('fire', 10.5, 13.5, 12); // bounce onto mid ledge, collect red gem
  springTo('fire', 16.5, 19, 9);
  go('fire', 25, { feet: 9 }); // flip lever B12 & reach Fire door!
  springTo('water', 10.5, 15.5, 12); // collect upper blue gem!
  springTo('water', 16.5, 19, 9);
  go('water', 29, { feet: 9 }); // Water door!
},

// 13. Curtain Leap
() => {
  springTo('fire', 8.5, 4.5, 13);
  go('fire', 15.5, { feet: 19 }); go('fire', 13.5); // pass lava curtain, red gem, flip Fire lever BRW heading left!
  springTo('water', 23.5, 27, 13);
  go('water', 21.6, { feet: 19 }); hop('water', -1, 30); go('water', 16.5); go('water', 18.5); // flip Water lever BRF heading right!
  springTo('fire', 11.5, 14.5, 11);
  springTo('water', 20.5, 17.5, 11);
},

// 14. Skyline Ferry
() => {
  go('fire', 6); // flip lever B14 -> belt goes RIGHT
  ferry('fire', 0, 23);
  springTo('fire', 25.5, 21, 11); // land left of upper spring x=23!
  go('fire', 19.5, { feet: 11 }); // flip lever M14 -> bridge ON!
  go('fire', 3.5, { feet: 11 }); // cross bridge, get red gem, flip Fire lever A14!
  go('fire', 20, { feet: 11 });
  go('water', 23, { feet: 17 });
  springTo('water', 25.5, 21.5, 11); // collect blue gem & hold Water button B14G -> A14&B14G opens summit gate!
  until(() => plat(1).y / T < 2.5);
  springTo('fire', 23.5, 24.5, 8);
  go('fire', 28, { feet: 8 }); // pass open gate, flip lever G14, reach Fire door!
  springTo('water', 23.5, 24.5, 8);
  go('water', 30, { feet: 8 }); // Water door!
},

// 15. Cloudspire Arch
() => {
  springTo('fire', 8.5, 10.5, 14);
  go('fire', 9.3, { feet: 14 }); hop('fire', -1, 42); go('fire', 3.5, { feet: 11 }); // flip Fire lever REV15 -> belt goes RIGHT!
  go('water', 5.4); hop('water', 1, 48);
  go('water', 21.5);
  springTo('water', 24.5, 21.5, 14);
  go('water', 16.5, { feet: 14 }); // mid blue gem
  go('water', 22.5, { feet: 14 }); hop('water', 1, 42); go('water', 26.5, { feet: 11 }); // blue gem & hold Water button S15W!
  go('fire', 9.2, { feet: 14 }); // drop left of box on mid deck
  pushBox('fire', 0, 14); // nudge box onto rightward belt -> carries box straight onto button S15A (x=20)!
  go('fire', 13, { feet: 14 }); // mid red gem
  until(() => lit('S15A'));
  springTo('fire', 9.5, 13.5, 7);
  go('fire', 15, { feet: 7 }); // flip S15L & Fire door!
  go('water', 22, { feet: 14 });
  go('water', 11.2, { feet: 14, jump: true });
  springTo('water', 9.5, 18, 7); // Water door!
},

// 16. Assembly Line
() => {
  go('fire', 12.5); go('water', 5.4); hop('water', 1, 46);
  go('water', 16.5); go('water', 22.5);
  springTo('fire', 1.5, 4, 12); pushBox('fire', 0, 9.8); go('fire', 13, { feet: 12 });
  go('fire', 2.4, { feet: 19 }); go('fire', 20);
  go('water', 9.5); hop('water', -1, 46); springTo('water', 1.5, 4, 12);
  springTo('water', 1.5, 4, 7); go('water', 26.5, { feet: 7 });
  until(() => plat(0).y / T < 11.5); go('fire', 20.6); hop('fire', 1, 44); go('fire', 27); go('water', 28, { feet: 7 });
},

// 17. Thermal Pistons
() => {
  go('water', 5.4); hop('water', 1, 46); go('water', 22.5); // water blue gem
  go('fire', 12.5); // lava red gem & hit Fire timer T17A (8s -> powers spring x=1!)
  springTo('fire', 1.5, 5, 13); // bounce to left mid ledge!
  go('water', 18.5); // Water hits Water timer T17B (8s -> bridge solid!)
  go('fire', 27.5, { feet: 13 });
  go('fire', 25.5, { feet: 13 }); // flips BOTH levers T17B & T17A without touching spring x=24!
  springTo('fire', 24.5, 15, 9);
  go('water', 9.5); hop('water', -1, 46);
  springTo('water', 1.5, 5, 13);
  go('water', 22, { feet: 13 });
  springTo('water', 24.5, 18, 9);
},

// 18. Pressure Valve
() => {
  go('water', 6.4); hop('water', 1, 46);
  go('water', 22.5); // water blue gem
  go('water', 18.5); // Water holds Water Basin B!
  for (let i = 0; i < 400; i++) {
    if (boxAt(0).y < 14 && boxAt(0).x > 13.5) break;
    tick({ fire: { dir: boxAt(0).x < 10.4 ? 1 : 0 } });
  }
  until(() => boxAt(0).y > 12.8 && boxAt(0).y < 13.2);
  springTo('fire', 10.5, 13.5, 13);
  pushBox('fire', 0, 20.5); // box holds Valve A -> VA&VB opens gate!
  until(() => plat(0).y / T < 11.5);
  go('fire', 15, { feet: 13 });
  go('fire', 12, { feet: 19 }); go('fire', 8);
  go('fire', 20.3); hop('fire', 1, 46);
  go('fire', 25.5); go('fire', 27.2); // walk through Fire lever VL (x=26) on the ground!
  go('water', 29);
},

// 19. Crossfire Belts
() => {
  go('fire', 5); go('fire', 9.5, { feet: 17 }); go('fire', 8.5, { feet: 17 }); go('fire', 10.1, { feet: 17 });
  go('water', 19, { feet: 13, jump: true }); go('water', 20.4, { feet: 17 }); go('water', 18.6, { feet: 17 }); go('water', 20.5, { feet: 17 });
  springTo('fire', 11.5, 13, 13); go('fire', 12.3, { feet: 13 }); go('fire', 28, { feet: 13, jump: true });
  springTo('water', 21.5, 24, 13); go('water', 30, { feet: 13, jump: true });
},

// 20. Piston Vault
() => {
  go('fire', 2.4); hop('fire', 1, 38); go('fire', 7.5);
  springTo('fire', 3.5, 6, 13);
  go('fire', 8.5, { feet: 13 });
  go('water', 5.4); hop('water', 1, 46); go('water', 22.5);
  springTo('water', 29.5, 25, 13);
  go('water', 23.5, { feet: 13 });
  go('fire', 9.5, { feet: 13 }); hop('fire', 1, 22);
  springTo('fire', 12.5, 6.2, 9);
  go('fire', 5.5, { feet: 9 });
  springTo('fire', 8.5, 15, 5);
  go('water', 22.5, { feet: 13 }); hop('water', -1, 44); go('water', 16.5, { feet: 13 });
  springTo('water', 12.5, 16, 9);
  go('water', 25.5, { feet: 9 });
  springTo('water', 23.5, 18, 5);
},

// 21. The Brass Seal
() => {
  go('water', 5.4); hop('water', 1, 46);
  springTo('water', 22.5, 15.5, 13);
  go('fire', 7.5);
  springTo('fire', 8.5, 14.5, 13);
  springTo('fire', 11.5, 6, 9);
  go('fire', 4.5, { feet: 9 });
  springTo('water', 19.5, 25, 9);
  go('water', 27.5, { feet: 9 }); go('water', 25.5, { feet: 9 });
  springTo('fire', 11.5, 15, 5);
  go('fire', 15, { feet: 5 });
  go('fire', 29.5, { feet: 19 }); go('fire', 27);
  go('water', 29.5, { feet: 19 }); go('water', 29);
},

// 22. Foundry Floor
() => {
  go('fire', 9.5);
  go('water', 5.4); hop('water', 1, 46); // hop lava
  go('water', 13.4); hop('water', 1, 46); // hop goo -> grab lower blue gem first!
  go('water', 22.5);
  go('water', 17.6); hop('water', -1, 48); // hop left over goo!
  fanTo('water', 11.5, 6, 11);
  fanTo('fire', 11.5, 7.5, 11);
  go('fire', 8.5, { feet: 11 }); hop('fire', 1, 46); // hop onto belt!
  fanTo('fire', 21.5, 27, 8);
  go('water', 8.5, { feet: 11 }); hop('water', 1, 46);
  fanTo('water', 21.5, 29, 8);
  go('water', 4, { feet: 8 });
},

// 23. Portal Express
() => {
  go('fire', 1.5); go('fire', 3.5); // flip lever P23B (x=2) -> belt goes RIGHT!
  pushBox('fire', 0, 8.2);
  go('fire', 12, { feet: 18 });
  go('fire', 27.5, { feet: 18 }); portal('fire', 0);
  go('fire', 5.5, { feet: 10 });
  pushBox('fire', 0, 21.5);
  go('water', 18, { feet: 18 }); go('water', 27.5, { feet: 18 }); portal('water', 0);
  go('water', 16.5, { feet: 10 }); until(() => plat(0).y / T < 2.5);
  go('fire', 20, { feet: 10 }); hop('fire', 1, 34); go('fire', 27.4, { feet: 10 });
  springTo('water', 10.5, 7.4, 5); go('water', 6, { feet: 5 });
},

// 24. Spring Portal
() => {
  go('fire', 9.5);
  springTo('fire', 1.5, 4, 13);
  portal('fire', 0);
  go('fire', 17, { feet: 6 }); // white crystal & flip Fire lever G24A (x=16) without touching portal 3 (x=19)!
  portal('fire', 1);
  go('fire', 11, { feet: 19 });
  go('fire', 16.5); hop('fire', 1, 42); // wait at 20.2 before spring 21!
  go('water', 7.4); hop('water', 1, 46);
  go('water', 19.5);
  springTo('water', 21.5, 24.5, 13);
  go('water', 28, { feet: 13, jump: true }); // grab right blue gem over portal? No, put gem at 24.5 or grab before portal!
  portal('water', 2);
  go('water', 13.5, { feet: 6 });
  portal('water', 3);
  go('water', 29.5, { feet: 19 }); // drop right of ledge cleanly!
  until(() => plat(0).y / T < 11.5);
  go('water', 25.5); go('water', 29);
  go('fire', 20.6); hop('fire', -1, 45);
  springTo('fire', 16.5, 13.5, 12); go('fire', 11.5, { feet: 12 }); go('fire', 13, { feet: 12 });
},

// 25. Double Piston
() => {
  go('fire', 6.5);
  springTo('fire', 7.5, 10, 13);
  go('fire', 10.5, { feet: 13 });
  go('water', 4.4); hop('water', 1, 46);
  go('water', 22.5);
  springTo('water', 25.5, 20, 13);
  go('water', 15, { feet: 13 });
  springTo('water', 17.5, 22, 9);
  go('water', 29, { feet: 9 }); // flips Water lever P25B (x=26) moving right -> upper bridge stays ON!
  springTo('fire', 17.5, 19.5, 9);
  springTo('fire', 21.5, 24, 5); go('fire', 26, { feet: 5 });
  springTo('water', 28.5, 25.5, 5); go('water', 11, { feet: 5 });
},

// 26. Clockwork Cascade
() => {
  go('fire', 10.5);
  fanTo('water', 1.5, 5, 11);
  go('water', 6.5, { feet: 11 });
  fanTo('fire', 1.5, 6.5, 11);
  go('water', 19.6, { feet: 11 }); hop('water', 1, 36); go('water', 26, { feet: 19 }); go('water', 22.5);
  go('water', 17.5); hop('water', -1, 48);
  go('water', 9.5); hop('water', -1, 46);
  fanTo('water', 1.5, 5, 11);
  wait(210);
  go('fire', 20.2, { feet: 11 });
  springTo('fire', 21.5, 26, 7);
  wait(210);
  go('water', 20.2, { feet: 11 });
  springTo('water', 21.5, 29, 7);
},

// 27. Smelter Split
() => {
  for (let i = 0; i < 400; i++) {
    if (boxAt(0).x > 15) break;
    tick({ fire: { dir: 1 } });
  }
  until(() => lit('GL27'));
  go('fire', 7.5);
  go('water', 24.5);
  go('fire', 8.8); hop('fire', 1, 36);
  springTo('fire', 13.5, 10, 11);
  go('fire', 11.5, { feet: 11 }); go('fire', 9.5, { feet: 11 });
  go('fire', 4.5, { feet: 11 });
  springTo('water', 25.5, 22, 11); // Water bounces cleanly from x=25 onto upper mid ledge!
  go('water', 22.5, { feet: 11 }); // blue gem!
  go('water', 23.5, { feet: 11 }); hop('water', 1, 44); go('water', 29, { feet: 11 }); // hop across gap 24..26 to Water door!
  springTo('fire', 5.5, 3.1, 6); go('fire', 1.6, { feet: 6 });
  go('water', 27.5, { feet: 11 }); hop('water', -1, 44); go('water', 23.5, { feet: 11 }); springTo('water', 22.5, 20, 6); go('water', 18, { feet: 6 });
},

// 28. Trapdoor Works
() => {
  go('fire', 6.5);
  springTo('fire', 1.5, 4, 11);
  pushBox('fire', 0, 14.5);
  go('fire', 12, { feet: 11 });
  springTo('water', 1.5, 4, 11);
  go('water', 12.8, { feet: 11 }); hop('water', 1, 36); go('water', 18, { feet: 11 });
  go('water', 22.5, { feet: 11 });
  until(() => plat(0).y / T < 11.5);
  go('water', 19.6, { feet: 11 }); hop('water', 1, 36); go('water', 26, { feet: 19 }); go('water', 22.5);
  go('water', 29);
  go('fire', 12.4, { feet: 11 }); hop('fire', 1, 42); go('fire', 18, { feet: 11 });
  springTo('fire', 23.5, 20.5, 6); go('fire', 16, { feet: 6 }); go('fire', 20, { feet: 6 });
},

// 29. Overclocked
() => {
  go('fire', 7.5);
  springTo('fire', 1.5, 4.5, 13);
  go('fire', 12.5, { feet: 13 });
  wait(210);
  go('fire', 5, { feet: 13 });
  springTo('fire', 2.5, 6, 9);
  go('fire', 7, { feet: 9 });
  go('water', 5.4); hop('water', 1, 46);
  go('water', 22.5);
  springTo('water', 26.5, 23.5, 13);
  go('water', 14.5, { feet: 13 });
  wait(210);
  go('water', 20.5, { feet: 13 });
  springTo('water', 22.5, 26, 9);
  go('water', 24.5, { feet: 9 }); go('water', 27, { feet: 9 });
  springTo('fire', 11.5, 15, 5); go('fire', 19, { feet: 5 });
  go('water', 29.5, { feet: 19 }); go('water', 30);
  go('fire', 29.5, { feet: 19 }); go('fire', 28);
},

// 30. The Grand Forge
() => {
  go('fire', 7.5);
  springTo('fire', 1.5, 3.5, 13);
  go('fire', 5, { feet: 13 });
  pushBox('fire', 0, 9.5);
  go('fire', 12.5, { feet: 13 });
  pushBox('fire', 0, 17.8);
  until(() => lit('K30A'));
  go('fire', 24.5, { feet: 13, jump: true }); portal('fire', 0);
  go('fire', 5.5, { feet: 9 });
  go('fire', 6.5, { feet: 9 });
  springTo('water', 1.5, 4, 13);
  go('water', 17.5, { feet: 13 });
  go('water', 24.5, { feet: 13, jump: true }); portal('water', 0);
  go('water', 29.5, { feet: 19 }); // flips K30B moving right -> opens gate 24 & drops!
  springTo('fire', 7.5, 12, 5); go('fire', 15, { feet: 5 });
  go('fire', 29.5, { feet: 19 }); until(() => plat(0).y / T < 11.5);
  go('water', 22.5); // grab water blue gem!
  go('fire', 26.5);
  go('water', 29);
},

// 31. Hard Light
() => {
  go('fire', 6); go('water', 17.95, { feet: 13 });
  go('water', 27, { feet: 13 });
  springTo('fire', 15.5, 12.5, 8); go('fire', 10, { feet: 8 });
  springTo('water', 29.5, 25.5, 8); go('water', 22.5, { feet: 8 }); go('water', 26, { feet: 8 }); go('fire', 2, { feet: 8 });
},

// 32. Prism Conveyor
() => {
  go('fire', 12); // lava red gem & flip Fire lever B32 -> belt moves RIGHT!
  springTo('fire', 1.5, 3.5, 11);
  pushBox('fire', 0, 9.8); // nudge mirror crate onto belt -> belt carries it to x=26 (under emitter 26,4)!
  go('fire', 13, { feet: 11 }); // upper red gem
  until(() => boxAt(0).x > 25);
  go('fire', 24.5, { feet: 11 });
  pushBox('fire', 0, 26.5); // align mirror crate cleanly at x=26.5 -> beam hits sensor G32 (29,10)!
  until(() => plat(0).y / T < 11.5);
  go('fire', 24.5, { feet: 11 }); hop('fire', 1, 36); go('fire', 30.2, { feet: 19 });
  go('fire', 26.5);
  go('water', 5.4); hop('water', 1, 46); go('water', 22.5); // water blue gem
  go('water', 9.5); hop('water', -1, 46);
  springTo('water', 1.5, 4, 11);
  go('water', 18, { feet: 11 }); // upper blue gem
  go('water', 24.5, { feet: 11 }); hop('water', 1, 36); go('water', 30.2, { feet: 19 });
  go('water', 29);
},

// 33. Refraction Spring
() => {
  // Initially mirror is '/' so downward beam bounces LEFT -> sensor SP33F -> Fire's spring x=1 is ON!
  go('fire', 7.5); // lava red gem
  springTo('fire', 1.5, 5, 12); // bounce onto left ledge, grab upper red gem!
  go('water', 5.4); hop('water', 1, 46);
  go('water', 14.5); // flip lever SW33 -> mirror turns '\' -> beam bounces RIGHT -> Water's spring x=29 is ON!
  go('water', 22.5); // water blue gem
  springTo('water', 29.5, 26, 12); // bounce onto right ledge, grab upper blue gem!
  go('fire', 7.3, { feet: 12 }); go('water', 25, { feet: 12 });
  springTo('fire', 8.5, 15, 8); // Fire bounces to summit!
  springTo('water', 23.5, 18.5, 8); springTo('fire', 12.5, 14.5, 4); go('fire', 16, { feet: 4 });
  go('water', 5, { feet: 8 });
},

// 34. Twin Beams
() => {
  go('fire', 7.5);
  springTo('fire', 1.5, 4, 13);
  go('fire', 7, { feet: 13 }); // grab red gem & flip Fire lever M34A -> left mirror turns '\' -> lights S34A!
  go('water', 5.4); hop('water', 1, 46);
  springTo('water', 21.5, 27, 13); // grabs blue gem & lands on right ledge!
  go('water', 24.5, { feet: 13 }); // grabs right blue gem & flips Water lever M34B!
  until(() => plat(0).y / T < 11.5);
  go('fire', 10, { feet: 19 });
  go('fire', 20.4); hop('fire', 1, 48); go('fire', 25); // wait outside Fire door while Water grabs lower blue gem!
  go('fire', 29); hop('fire', -1, 30); go('fire', 24.4); hop('fire', -1, 52); go('fire', 16);
  go('water', 29.5, { feet: 19 }); go('water', 22.5); go('water', 29.5);
  springTo('fire', 11.5, 16.4, 10); go('fire', 14, { feet: 10 });
},

// 35. Solar Switchboard
() => {
  go('fire', 7.5);
  springTo('fire', 1.5, 4, 13);
  go('fire', 12.5, { feet: 13 });
  pushBox('fire', 0, 15.5);
  go('fire', 4, { feet: 13 });
  until(() => lit('BR35'));
  springTo('fire', 2.5, 5, 9);
  springTo('water', 1.5, 4, 13);
  go('water', 14.2, { feet: 13 }); hop('water', 1, 34); go('water', 17.5, { feet: 13 });
  go('water', 16.5, { feet: 13 }); hop('water', -1, 34); go('water', 4, { feet: 13 });
  springTo('water', 2.5, 5, 9);
  go('water', 26, { feet: 9 });
  springTo('fire', 11.5, 15, 5);
  go('fire', 29.5, { feet: 19 }); go('fire', 25);
  go('water', 29.5, { feet: 19 }); go('water', 22.5);
  go('water', 29);
  go('fire', 26.5);
},

// 36. Mirror Drop
() => {
  go('fire', 6.5);
  springTo('fire', 1.5, 4, 11);
  pushBox('fire', 0, 14.5); // park mirror crate '\' on trapdoor directly below emitter (14,13)!
  go('fire', 12, { feet: 11 });
  springTo('water', 1.5, 4, 11);
  go('water', 12.8, { feet: 11 }); hop('water', 1, 36); go('water', 18, { feet: 11 });
  go('water', 22.5, { feet: 11 }); // flip lever TD36 -> trapdoor vanishes -> mirror crate drops to (14,18) -> deflects beam RIGHT into sensor G36 (16,18)!
  until(() => plat(0).y / T < 11.5);
  go('water', 26, { feet: 19 }); go('water', 22.5); go('water', 29);
  springTo('fire', 10.5, 7.5, 6); go('fire', 6, { feet: 6 });
  go('fire', 5, { feet: 6 }); hop('fire', 1, 32); go('fire', 26.5, { feet: 6 }); go('fire', 25, { feet: 6 });
},

// 37. Prism Portal
() => {
  go('fire', 1.5); go('fire', 3.5); // flip lever B37 -> belt goes RIGHT!
  pushBox('fire', 0, 8.2); // mirror crate '\' rides belt into portal (28,17) -> pops out at (3,9)!
  go('fire', 12, { feet: 18 });
  go('fire', 27.5, { feet: 18 }); portal('fire', 0);
  go('fire', 5.5, { feet: 10 });
  pushBox('fire', 0, 15.5); // align mirror crate under emitter (15,4) -> deflects beam RIGHT to sensor G37 (22,9)!
  until(() => plat(0).y / T < 2.5);
  go('fire', 14, { feet: 10 }); hop('fire', 1, 34); go('fire', 26.5, { feet: 10 });
  go('water', 18, { feet: 18 });
  go('water', 27.5, { feet: 18 }); portal('water', 0);
  go('water', 14, { feet: 10 }); hop('water', 1, 34); go('water', 29, { feet: 10 });
  go('fire', 17.5, { feet: 10 }); hop('fire', -1, 38); go('fire', 12, { feet: 10 });
  springTo('fire', 9.5, 6, 5); go('fire', 5, { feet: 5 });
},

// 38. Kaleidoscope
() => {
  go('fire', 10); // lava red gem & flip Fire lever K38A (x=9) -> stays ON forever!
  springTo('fire', 1.5, 4, 13);
  go('water', 5.4); hop('water', 1, 46);
  go('water', 13.5); // flip Water lever K38B -> BR38 solid!
  until(() => lit('BR38'));
  go('fire', 13, { feet: 13 });
  go('fire', 4, { feet: 13 });
  springTo('fire', 2.5, 5, 9);
  go('fire', 6.2, { feet: 9 });
  go('water', 11); // flip K38B OFF -> SP38 ON!
  springTo('fire', 7.5, 11.5, 5);
  go('fire', 15, { feet: 5 });
  go('water', 13.5); // BR38 back ON!
  until(() => lit('BR38'));
  hop('water', -1, 36); // hop clean over lever K38B (x=12) so BR38 stays ON!
  go('water', 9.5); hop('water', -1, 46);
  springTo('water', 1.5, 4, 13);
  go('water', 26, { feet: 13 });
  springTo('water', 28.5, 25, 9);
  go('water', 29.5, { feet: 19 });
  until(() => plat(0).y / T < 11.5);
  go('water', 22.5);
  go('fire', 29.5, { feet: 19 }); go('fire', 26.5);
  go('water', 29);
},

// 39. Glacier Launch
() => {
  go('fire', 7.5);
  springTo('fire', 1.5, 4, 12);
  go('fire', 7, { feet: 12 });
  go('water', 5.4); hop('water', 1, 46); go('water', 22.5);
  springTo('water', 29.5, 26, 12);
  go('water', 24.5, { feet: 12 });
  springTo('fire', 9.5, 15, 8);
  go('fire', 18, { feet: 8 }); hop('fire', -1, 32); go('fire', 15, { feet: 8 });
  springTo('water', 9.5, 17, 8); springTo('water', 11.5, 9.7, 4); go('water', 5, { feet: 4 });
},

// 40. Frost Bridge
() => {
  go('water', 4.5, { feet: 16 }); go('fire', 27.3, { feet: 16 });
  go('water', 18.5, { feet: 19 }); springTo('water', 24.5, 28, 16);
  go('water', 29.5, { feet: 16 }); springTo('fire', 28.5, 24.5, 10);
  go('fire', 22.6, { feet: 10 }); springTo('water', 30.5, 26, 10); go('water', 10, { feet: 10 }); go('water', 8, { feet: 10 }); go('fire', 11, { feet: 10 }); springTo('fire', 12.5, 16.5, 5); go('fire', 14.7, { feet: 5 }); go('fire', 23.5, { feet: 5 }); go('fire', 22, { feet: 5 }); go('water', 7, { feet: 10 });
},

// 41. Cold Conveyor
() => {
  go('fire', 12); go('fire', 10); // lava red gem & flip Fire lever CB41 (flip:true) heading left -> belt goes RIGHT!
  go('water', 5.4); hop('water', 1, 46);
  go('water', 22.5);
  springTo('fire', 1.5, 3.5, 11);
  pushBox('fire', 0, 9.8);
  go('fire', 13, { feet: 11 });
  until(() => boxAt(0).x > 25);
  go('fire', 24.5, { feet: 11 });
  pushBox('fire', 0, 26.5);
  until(() => plat(0).y / T < 11.5);
  go('fire', 11.5, { feet: 11, jump: true });
  go('water', 9.5); hop('water', -1, 46);
  springTo('water', 1.5, 4, 11);
  go('water', 18, { feet: 11 });
  go('water', 24.5, { feet: 11 }); hop('water', 1, 36); go('water', 30.2, { feet: 19 });
  go('water', 29);
  springTo('fire', 10.5, 7.5, 6); go('fire', 5.5, { feet: 6 }); go('fire', 7, { feet: 6 });
},

// 42. Cryo Prism
() => {
  go('water', 4.5); go('fire', 27.5, { feet: 13 });
  go('water', 21, { feet: 16 }); springTo('water', 24.5, 28, 13); go('water', 30, { feet: 13 });
  springTo('fire', 2.5, 5.5, 8);
  go('fire', 7.2, { feet: 8 }); springTo('water', 30.5, 27, 8); go('water', 15.5, { feet: 8 }); go('water', 27, { feet: 8 }); go('fire', 5, { feet: 8 });
},

// 43. Shatterfrost
() => {
  go('fire', 7.5);
  springTo('fire', 1.5, 4.5, 13);
  go('fire', 12.5, { feet: 13 });
  wait(210);
  go('fire', 5, { feet: 13 });
  go('water', 5.4); hop('water', 1, 46); go('water', 22.5);
  springTo('water', 26.5, 23.5, 13);
  go('water', 14.5, { feet: 13 });
  wait(210);
  go('water', 20.5, { feet: 13 });
  springTo('water', 22.5, 25, 9);
  go('water', 27, { feet: 9 });
  springTo('fire', 2.5, 5.5, 9); springTo('fire', 11.5, 15, 5);
  go('fire', 29.5, { feet: 19 }); go('fire', 28);
  go('water', 29.5, { feet: 19 }); go('water', 29.5);
},

// 44. Permafrost Vault
() => {
  go('water', 5); // freeze left lake!
  go('fire', 15); // cross frozen left lake, flip Fire lever FR44B -> freezes right lake & powers upper bridge!
  go('water', 15);
  springTo('fire', 16.5, 14, 9);
  go('fire', 4, { feet: 9, jump: true });
  springTo('water', 16.5, 20, 9);
  go('water', 28, { feet: 9 }); // blue gem & flip Water lever G44B!
  go('fire', 7, { feet:9 });
  until(() => plat(0).y / T < 11.5);
  springTo('fire', 9.5, 15, 5);
  go('fire', 29.5, { feet: 19 });
  go('fire', 24.4); hop('fire', -1, 52); // hop left over water pool!
  go('fire', 7.5);
  go('fire', 21.5); hop('fire', 1, 48); go('fire', 25); // hop clean over ~~ (22..23)!
  go('water', 29.5, { feet: 19 }); go('water', 22.5); go('water', 29);
  go('fire', 26.5);
},

// 45. Observatory Crown
() => {
  go('fire', 12); go('fire', 10);
  springTo('fire', 1.5, 3.5, 13);
  pushBox('fire', 0, 9.8);
  go('fire', 13, { feet: 13 });
  until(() => boxAt(0).x > 23.2);
  until(() => lit('S45'));
  go('fire', 4, { feet: 13 });
  springTo('fire', 2.5, 5, 9);
  springTo('water', 1.5, 4, 13);
  go('water', 18, { feet: 13 });
  go('water', 4, { feet: 13 });
  springTo('water', 2.5, 5, 9);
  go('water', 29.5, { feet: 19 });
  springTo('fire', 9.5, 15, 5); go('fire', 17, { feet: 5 });
  go('fire', 29.5, { feet: 19 }); go('fire', 25.6);
  until(() => plat(0).y / T < 13.2);
  go('water', 21.5);
  go('water', 29);
  go('fire', 26.5);
},

// 46. Starlight Guide
() => {
  fairy(0, 9.5, 6.5); fairyAt(0);
  if (Game.solo) { go('fire', 15.5); go('water', 16); }
  else goBoth(15.5, 16);
  fairy(0, 21.5, 6.5); fairyAt(0); go('water', 27.5); go('fire', 25.8);
  fairy(0, 26.5, 4.5); fairyAt(0); springTo('fire', 27.5, 23, 7); go('fire', 22, { feet: 7 });
  springTo('water', 29.5, 25, 7); fairy(0, 9.5, 6.5); fairyAt(0); go('water', 6, { feet: 7 });
},

// 47. Geyser Wisp
() => {
  fairy(0, 4.5, 15.5); fairyAt(0);
  go('fire', 7.5);
  springTo('fire', 1.5, 5, 12);
  fairy(0, 27.5, 15.5); fairyAt(0);
  go('water', 5.4); hop('water', 1, 46); go('water', 22.5);
  springTo('water', 29.5, 26, 12);
  fairy(0, 15.5, 9.5); fairyAt(0);
  go('water', 24.5, { feet: 12 }); go('fire', 7, { feet: 12 });
  springTo('fire', 8.5, 15, 7); go('fire', 18, { feet: 7 });
  fairy(0, 22.5, 3.5); fairyAt(0);
  springTo('water', 23.5, 18, 7); go('water', 20, { feet: 7 }); go('fire', 15, { feet: 7 });
},

// 48. Belt Sprite
() => {
  go('fire', 6.5);
  fairy(0, 10.5, 5.5); fairyAt(0);
  springTo('fire', 1.5, 3.5, 11);
  pushBox('fire', 0, 9.6);
  until(() => boxAt(0).x > 13.8);
  go('fire', 11.5, { feet: 11 }); go('fire', 8, { feet: 11 }); // grab red gem & wait on stone x=8 off the belt!
  springTo('water', 1.5, 4, 11);
  go('water', 12.2, { feet: 11 }); hop('water', 1, 38); go('water', 18, { feet: 11 });
  fairy(0, 20.5, 5.5); fairyAt(0);
  until(() => plat(0).y / T < 11.5);
  go('water', 26, { feet: 19 }); go('water', 22.5); go('water', 29);
  fairy(0, 5.5, 4.5); fairyAt(0); springTo('fire', 5.5, 8.5, 6); go('fire', 10.5, { feet: 6 }); go('fire', 8, { feet: 6 });
},

// 49. Twin Wisps
() => {
  fairy(0, 12.5, 6.5); fairy(1, 19.5, 6.5); fairyAt(0); fairyAt(1); // BOTH rings held simultaneously!
  go('fire', 7.5);
  springTo('fire', 1.5, 4, 13);
  go('fire', 13, { feet: 13 }); // mid red gem
  go('fire', 4, { feet: 13 });
  springTo('fire', 2.5, 5, 9); // upper red gem
  go('fire', 7.5, { feet:9 });
  springTo('water', 1.5, 4, 13);
  go('water', 18, { feet: 13 }); // mid blue gem
  go('water', 4, { feet: 13 });
  springTo('water', 2.5, 5, 9);
  go('water', 26, { feet: 9 }); // upper blue gem
  fairy(0, 15.5, 2.5); fairyAt(0); springTo('fire', 9.5, 15, 5);
  fairy(0, 12.5, 6.5); fairyAt(0); go('fire', 29.5, { feet: 19 }); go('fire', 25.5);
  go('water', 29.5, { feet: 19 }); go('water', 22.5); // water blue gem!
  go('water', 29);
  go('fire', 26.5);
},

// 50. Shadow Span
() => {
  fairy(0, 15.5, 6.5); fairyAt(0); go('fire', 14);
  fairy(0, 22.5, 8.5); fairyAt(0); go('fire', 22.5); go('water', 14);
  fairy(0, 15.5, 6.5); fairyAt(0); until(() => plat(1).y / T > 15.5); go('water', 29);
  until(() => plat(0).y / T < 7.5); springTo('fire', 29.5, 26, 7);
  fairy(0, 22.5, 8.5); fairyAt(0); go('fire', 14, { feet: 7 });
  fairy(0, 15.5, 6.5); fairyAt(0); go('fire', 4, { feet: 7 });
},

// 51. Eclipse Beams
() => {
  fairy(0, 15.5, 5.5); fairyAt(0); // Ring EM51 -> ignites sun lantern!
  go('fire', 12); go('fire', 10); // lava red gem & flip B51 heading left -> belt goes RIGHT!
  springTo('fire', 1.5, 3.5, 11);
  pushBox('fire', 0, 9.8);
  go('fire', 13, { feet: 11 });
  until(() => boxAt(0).x > 25);
  go('fire', 24.5, { feet: 11 });
  pushBox('fire', 0, 26.5);
  until(() => plat(0).y / T < 11.5);
  go('fire', 24.5, { feet: 11 }); hop('fire', 1, 36); go('fire', 30.2, { feet: 19 });
  go('fire', 25.6); go('fire', 28);
  go('water', 5.4); hop('water', 1, 46); go('water', 22.5);
  go('water', 9.5); hop('water', -1, 46);
  springTo('water', 1.5, 4, 11);
  go('water', 18, { feet: 11 });
  springTo('water', 25.5, 22, 6);
  fairy(0, 17.5, 3.5); fairyAt(0); go('water', 5, { feet: 6 });
},

// 52. Nocturne Relay
() => {
  fairy(0, 6.5, 8.5); fairyAt(0); // powers Fire's spring 1!
  go('fire', 9.5);
  springTo('fire', 1.5, 4, 13);
  portal('fire', 0);
  go('fire', 17, { feet: 6 }); go('fire', 15, { feet: 6 }); // white crystal & flip Fire lever G52A!
  portal('fire', 1);
  go('fire', 11, { feet: 19 });
  go('fire', 15);
  fairy(0, 25.5, 8.5); fairyAt(0); // powers Water's spring 21!
  go('water', 7.4); hop('water', 1, 46); go('water', 19.5);
  springTo('water', 21.5, 24.5, 13);
  go('water', 28, { feet: 13, jump: true });
  portal('water', 2);
  go('water', 13.5, { feet: 6 }); go('water', 15.5, { feet: 6 }); // flip Water lever G52B!
  portal('water', 3);
  go('water', 29.5, { feet: 19 });
  until(() => plat(0).y / T < 11.5);
  go('water', 25); go('water', 29);
  fairy(0, 14.5, 14.5); fairyAt(0); springTo('fire', 16.5, 14.5, 12); go('fire', 12, { feet: 12 });
},

// 53. Polarized
() => {
  go('fire', 7.5);
  springTo('fire', 1.5, 4, 13);
  go('fire', 27.5, { feet: 13 }); go('fire', 25, { feet: 13 }); // cross fire veil, mid red gem & flip Fire lever P53A!
  go('fire', 4, { feet: 13 });
  springTo('fire', 2.5, 5, 9); // upper red gem!
  springTo('water', 1.5, 4, 13);
  springTo('water', 2.5, 5, 9); // bounce straight to upper left ledge!
  go('water', 28, { feet: 9 }); // cross water veil, upper blue gem & flip Water lever P53B -> opens gate & summit spring!
  until(() => lit('P53A&P53B'));
  springTo('fire', 9.5, 15, 5); // white crystal!
  go('fire', 29.5, { feet: 19 }); go('fire', 25.6);
  go('water', 29.5, { feet: 19 }); go('water', 22.5); // water blue gem!
  // Also grab mid blue gem at (17.5, 12.5) by jumping from right mid ledge? Let's drop Water onto right mid ledge (26, 13) first!
  go('water', 29);
  go('fire', 26.5);
},

// 54. Chrono Forge
() => {
  go('fire', 9.5); // lava red gem & hit Fire timer T54 (10s -> spring 1 ON!)
  springTo('fire', 1.5, 3.5, 11);
  pushBox('fire', 0, 14.5); // park box on trapdoor!
  go('fire', 12, { feet: 11 });
  go('fire', 12.8, { feet: 11 }); hop('fire', 1, 36); go('fire', 20, { feet: 11 });
  go('fire', 16.5, { feet: 11 }); hop('fire', -1, 38); go('fire', 2.2, { feet: 19 }); // drop off left edge cleanly!
  go('fire', 9.5);
  springTo('water', 1.5, 4, 11);
  go('water', 12.8, { feet: 11 }); hop('water', 1, 36); go('water', 22.5, { feet: 11 }); // hop over box, upper blue gem & flip Water lever TD54!
  until(() => plat(0).y / T < 11.5);
  go('water', 26, { feet: 19 }); go('water', 22.5); go('water', 29);
  go('fire', 7.5); go('fire', 9.5); // step off & re-strike timer T54 to refresh!
  springTo('fire', 1.5, 4, 11);
  go('fire', 12.4, { feet: 11 }); hop('fire', 1, 42); go('fire', 18, { feet: 11 }); hop('fire', 1, 31);
  springTo('fire', 24.5, 21, 6); go('fire', 8, { feet: 6 });
},

// 55. Shattered Prism
() => {
  fairy(0, 8.5, 5.5); fairy(1, 19.5, 9.5); fairyAt(0); fairyAt(1);
  go('fire', 28, { feet: 13 }); fairy(0, 3.5, 4.5); fairy(1, 22.5, 5.5); fairyAt(0); fairyAt(1);
  go('water', 22.5, { feet: 16 }); springTo('water', 7.5, 4.5, 9);
  go('water', 2.7, { feet:9 }); fairy(0, 12.5, 4.5); fairy(1, 19.5, 9.5); fairyAt(0); fairyAt(1);
  hop('water', 1, 34); go('water', 27, { feet: 9 }); go('fire', 2, { feet: 13 });
},

// 56. Gravity Well
() => {
  go('fire', 9.5); // lava red gem & hold Fire button FN56!
  go('water', 5.4); hop('water', 1, 46); // hop lava
  go('water', 13.4); hop('water', 1, 46); // hop goo -> water blue gem!
  go('water', 22.5);
  go('water', 17.6); hop('water', -1, 48); // hop left over goo!
  fanTo('water', 11.5, 4.5, 13);
  go('water', 7.5, { feet: 13 }); // flip Water lever FN56 (x=6) moving right -> fan stays ON!
  fanTo('fire', 11.5, 15.5, 13);
  go('fire', 25.5, { feet: 13 }); portal('fire', 0); // portal up to upper left ledge!
  go('fire', 8, { feet: 9 }); // grabs upper red gem & flips Fire lever B56 -> upper bridge solid!
  fanTo('water', 11.5, 15.5, 13); // Water drifts across active fan right onto mid bridge!
  go('water', 25.5, { feet: 13 }); portal('water', 0);
  go('water', 29.5, { feet: 19 }); // crosses upper bridge, grabs upper blue gem, flips Water lever G56 -> gate opens!
  springTo('fire', 9.5, 15, 5); go('fire', 18, { feet: 5 });
  go('fire', 29.5, { feet: 19 }); go('fire', 25.6); until(() => plat(0).y / T < 11.5);
  go('water', 29);
  go('fire', 26.5);
},

// 57. The Twin Citadel
() => {
  for (let i = 0; i < 400; i++) {
    if (boxAt(0).x > 15) break;
    tick({ fire: { dir: 1 } });
  }
  until(() => lit('GL57'));
  go('fire', 7.5);
  go('water', 24.5);
  fairy(0, 13.5, 14.5); fairyAt(0); // Fairy powers Fire's spring 13!
  go('fire', 8.8); hop('fire', 1, 36);
  springTo('fire', 13.5, 10, 11);
  go('fire', 11.5, { feet: 11 }); go('fire', 9.5, { feet: 11 }); // red gem & Fire lever GR57!
  go('fire', 4.5, { feet: 11 }); // Wait on the inactive launcher until Water latches the other tower.
  fairy(0, 25.5, 14.5); fairyAt(0); // Fairy powers Water's spring 25!
  springTo('water', 25.5, 22, 11);
  go('water', 22.5, { feet: 11 });
  go('water', 23.5, { feet: 11 }); hop('water', 1, 44); go('water', 29, { feet: 11 }); // Water opens the last latch from the east tower.
  fairy(0, 3.5, 4.5); fairyAt(0); springTo('fire', 4.5, 6, 6); go('fire', 9.5, { feet: 6 });
  fairy(0, 23.5, 4.5); fairyAt(0); go('water', 27.5, { feet: 11 }); hop('water', -1, 44);
  springTo('water', 22.5, 20, 6); go('water', 17.9, { feet: 6 }); until(() => lit('C57')); go('fire', 12, { feet: 6 });
},

// 58. Umbra Engine
() => {
  fairy(0, 21.5, 7.5); fairyAt(0); // Fairy powers emitter!
  go('fire', 12); go('fire', 10); // lava red gem & flip Fire lever B58 heading left!
  springTo('fire', 1.5, 3.5, 13);
  pushBox('fire', 0, 9.8);
  go('fire', 13, { feet: 13 });
  until(() => boxAt(0).x > 23.2);
  until(() => lit('S58')); // beam refracts off mirror crate -> freezes pool & solidifies upper bridge!
  go('fire', 4, { feet: 13 });
  springTo('fire', 2.5, 5, 9);
  go('fire', 6.8, { feet: 9 }); fairy(0, 8.5, 3.5); fairyAt(0);
  springTo('fire', 9.5, 15, 5); // white crystal!
  go('fire', 18, { feet: 5 }); go('fire', 29.5, { feet: 19 }); go('fire', 25.6);
  springTo('water', 1.5, 4, 13);
  go('water', 18, { feet: 13 });
  go('water', 4, { feet: 13 });
  springTo('water', 2.5, 5, 9);
  go('water', 29.5, { feet: 19 });
  fairy(0, 28.5, 15.5); fairyAt(0); until(() => plat(0).y / T < 13.2);
  go('water', 21.5);
  go('water', 29);
  go('fire', 26.5);
},

// 59. Ascension
() => {
  fairy(0, 7.5, 15.5); fairyAt(0); // Open the lower boarding spring.
  go('fire', 7.5);
  springTo('fire', 1.5, 3.5, 13);
  go('fire', 5, { feet: 13 }); // flip Fire lever B59 -> belts go RIGHT!
  // The belt switch keeps the lower spring live; move the wisp to power the upper ring.
  fairy(0, 15.5, 7.5); fairyAt(0);
  pushBox('fire', 0, 9.5);
  go('fire', 12.5, { feet: 13 });
  pushBox('fire', 0, 17.8);
  until(() => lit('K59A')); // K59A&F59 turns upper bridge ON!
  go('fire', 24.5, { feet: 13, jump: true }); portal('fire', 0);
  go('fire', 5.5, { feet: 9 });
  go('fire', 7.5, { feet: 9 });
  springTo('water', 1.5, 4, 13);
  go('water', 17.5, { feet: 13 });
  go('water', 24.5, { feet: 13, jump: true }); portal('water', 0);
  go('water', 29.5, { feet: 19 }); // crosses upper bridge, grabs blue gem, flips Water lever K59B!
  fairy(0, 18.5, 2.5); fairyAt(0); springTo('fire', 9.5, 15, 5); go('fire', 18, { feet: 5 });
  fairy(0, 28.5, 15.5); fairyAt(0); go('fire', 29.5, { feet: 19 }); go('fire', 25.6);
  until(() => plat(0).y / T < 13.2); go('water', 21.5);
  go('water', 29);
  go('fire', 26.5);
},

// 60. Celestial Confluence (Season 2 Grand Finale!)
() => {
  fairy(0, 15.5, 15.5); fairyAt(0);
  go('fire', 12); go('fire', 10); // Turn the cargo belt right.
  go('water', 5.4); hop('water', 1, 46); go('water', 22.5); go('water', 9.5); hop('water', -1, 46);
  springTo('fire', 1.5, 3.5, 13); springTo('water', 1.5, 4, 13);
  pushBox('fire', 0, 9.8); go('fire', 13, { feet: 13 }); go('water', 18.5, { feet: 13 });
  until(() => boxAt(0).x > 23.2); fairy(0, 21.5, 7.5); fairyAt(0); until(() => lit('S60'));
  go('fire', 22.8, { feet: 13 }); hop('fire', 1, 36); portal('fire', 0); go('fire', 7.5, { feet: 9 });
  go('water', 22.8, { feet: 13 }); hop('water', 1, 36); portal('water', 0); go('water', 27.5, { feet: 9 });
  // Leave the water latch on: clear it with a hop instead of switching it off walking back.
  hop('water', -1, 40); go('water', 11, { feet: 9 }); until(() => lit('K60A&K60B'));
  springTo('fire', 9.5, 14.5, 5); springTo('water', 9.5, 17.5, 5);
  go('fire', 14.5, { feet: 5 }); fairy(0, 5.5, 2.5); fairyAt(0); go('water', 3, { feet: 5 });
  fairy(0, 16.5, 2.5); fairyAt(0); until(() => plat(0).y / T > 4.8);
  go('fire', 29.2, { feet: 5 });
}
]

