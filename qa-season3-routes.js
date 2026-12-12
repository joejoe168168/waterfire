[
  /* S3-1 Tidal Drift */
  ({ go, goBoth, land, walkTo, cx }) => {
    go('water', 16.5);
    go('water', 29.0);
    walkTo('fire', 26.5, () => cx('fire') > 25.2, 900);
    land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-2 Coral Forcefield */
  ({ go, goBoth, springTo, land }) => {
    springTo('fire', 3.5, 6.5, 15, { holdDir: 0 });
    go('fire', 11.8); land('fire');
    go('fire', 15.5);
    springTo('water', 20.5, 22.5, 15, { holdDir: 0 });
    go('water', 25.5);
    go('water', 29.0);
    go('fire', 28.5); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-3 Sun & Moon Reef */
  ({ go, goBoth, hop, land }) => {
    go('fire', 7.8); hop('fire', 1, 24); land('fire');
    go('fire', 12.5); hop('fire', 1, 22); land('fire');
    go('fire', 14.8);
    go('water', 1.4); // flips water-only flip:true P3 ON -> Moon solid!
    go('fire', 21.5); hop('fire', 1, 22); land('fire'); go('fire', 24.4);
    go('water', 3.5); // walks right through lever 2 -> P3 OFF -> Sun solid!
    go('water', 7.8); hop('water', 1, 24); land('water');
    go('water', 12.5); hop('water', 1, 22); land('water');
    go('water', 14.8);
    go('fire', 26.2); // flips fire-only P3 ON -> Moon solid!
    go('water', 22.0); hop('water', 1, 22); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-4 Reef Cannon */
  ({ go, goBoth, land, enterCannon, cx }) => {
    go('water', 22.2);
    enterCannon('fire', 5.5, () => cx('fire') > 22.5, 700);
    land('fire');
    go('fire', 26.2);
    go('fire', 28.5); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-5 Upside-Down Tide */
  ({ go, goBoth, land, until, grav }) => {
    go('fire', 6.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 20.5);
    go('fire', 24.5); until(() => grav('fire') > 0, 200); land('fire');
    go('water', 15.5);
    goBoth(27.0, 29.0);
  },

  /* S3-6 Cargo Current */
  ({ go, goBoth, springTo, until, lit }) => {
    go('fire', 1.35);
    springTo('water', 4.5, 16.5, 15, { holdDir: 0 });
    until(() => lit('G6'), 800);
    go('water', 29.0);
    springTo('fire', 4.5, 11.5, 15, { holdDir: 0 });
    go('fire', 27.0);
    goBoth(27.0, 29.0);
  },

  /* S3-7 Amber Vault */
  ({ go, goBoth, springTo, pushBox, until, lit, land }) => {
    pushBox('fire', 0, 10.6);
    until(() => lit('V7'), 600);
    springTo('fire', 9.5, 12.0, 15, { holdDir: 0 });
    go('fire', 24.5); land('fire'); go('fire', 21.2); go('fire', 27.0);
    springTo('water', 9.5, 12.0, 15, { holdDir: 0 });
    go('water', 24.5); land('water'); go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-8 Twin Cannons */
  ({ go, goBoth, hop, springTo, enterCannon, land, cx }) => {
    springTo('fire', 1.5, 4.5, 14, { holdDir: 0 });
    go('fire', 5.8); land('fire');
    enterCannon('fire', 6.5, () => cx('fire') > 21.0, 700); land('fire');
    go('fire', 24.2);
    enterCannon('water', 7.5, () => cx('water') > 11.5, 700); land('water');
    go('water', 16.2);
    go('water', 18.2); hop('water', 1, 45, { hold: 20 }); land('water');
    go('fire', 28.0); land('fire');
    go('fire', 27.0); go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-9 Phase Ladder */
  ({ go, goBoth, hop, land }) => {
    go('fire', 8.0); go('fire', 4.6); hop('fire', 1, 28); land('fire');
    go('fire', 9.2); hop('fire', 1, 26); land('fire'); go('fire', 11.5);
    go('water', 16.5);
    go('water', 18.2); hop('water', 1, 28); land('water');
    go('water', 21.2); hop('water', -1, 26); land('water'); go('water', 18.8);
    go('fire', 11.2); hop('fire', -1, 26); land('fire');
    go('fire', 7.5); hop('fire', -1, 26); land('fire'); go('fire', 4.5);
    go('water', 19.7); hop('water', 1, 30); land('water');
    go('water', 22.8); hop('water', 1, 26); land('water'); go('water', 28.0);
    go('water', 29.8); land('water');
    goBoth(4.0, 29.0);
  },

  /* S3-10 Ceiling Delivery */
  ({ go, goBoth, pushBox, walkTo, until, lit, grav, land, cx }) => {
    go('water', 6.5); until(() => lit('Lift10'), 120);
    pushBox('fire', 0, 14.4);
    until(() => lit('CD10'), 600);
    walkTo('fire', 21.5, () => cx('fire') > 21.0, 600);
    if (grav('fire') < 0) until(() => grav('fire') > 0, 200);
    land('fire');
    walkTo('water', 21.5, () => cx('water') > 21.0, 600);
    if (grav('water') < 0) until(() => grav('water') > 0, 200);
    land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-11 Riptide Relay */
  ({ go, goBoth, walkTo, enterCannon, feet, land, cx }) => {
    go('fire', 11.5);
    walkTo('water', 6.5, () => feet('water') < 11.8, 600);
    go('water', 10.0); land('water');
    go('water', 22.0);
    walkTo('fire', 6.5, () => feet('fire') < 11.8, 600);
    go('fire', 9.0); land('fire');
    enterCannon('fire', 10.5, () => cx('fire') > 19.0, 700); land('fire');
    go('fire', 24.0);
    go('fire', 26.5); land('fire');
    go('water', 26.5); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-12 Cannonball Crate */
  ({ go, goBoth, pushBox, until, lit }) => {
    go('water', 1.4);
    pushBox('fire', 0, 8.3);
    until(() => lit('BR12'), 600);
    go('fire', 13.0, { jump: true }); go('fire', 27.0);
    go('water', 17.0, { jump: true }); go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-13 Tidal Flip */
  ({ go, goBoth, land, until, grav }) => {
    go('fire', 5.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 14.8);
    go('water', 16.0);
    go('fire', 24.8);
    go('fire', 26.5); until(() => grav('fire') > 0, 200); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-14 Sunken Sluice */
  ({ go, goBoth, walkTo, feet, land }) => {
    walkTo('fire', 2.5, () => feet('fire') < 11.8, 500);
    go('fire', 5.0); land('fire'); go('fire', 7.8);
    go('fire', 10.5); land('fire'); go('fire', 13.5);
    walkTo('water', 2.5, () => feet('water') < 11.8, 500);
    go('water', 5.0); land('water');
    go('water', 18.0); land('water');
    walkTo('water', 20.5, () => feet('water') < 11.8, 500);
    go('water', 26.5); land('water');
    go('water', 29.0); land('water');
    go('fire', 29.5); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-15 Abyssal Arch */
  ({ go, goBoth, hop, walkTo, springTo, enterCannon, feet, grav, land, until, cx }) => {
    walkTo('fire', 2.5, () => feet('fire') < 8.8, 600);
    go('fire', 6.0); land('fire');
    go('fire', 8.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 15.5);
    walkTo('water', 2.5, () => feet('water') < 8.8, 600);
    go('water', 10.5); land('water');
    go('water', 19.0);
    springTo('water', 21.5, 23.2, 9, { holdDir: 0 });
    go('water', 25.0);
    enterCannon('water', 26.5, () => cx('water') < 18.5 && feet('water') < 5.5, 700); land('water');
    go('water', 16.0);
    go('fire', 18.5); until(() => grav('fire') > 0, 200); land('fire');
    go('fire', 13.0);
    go('water', 29.0); land('water');
    go('fire', 20.5); hop('fire', 1, 50, { hold: 28 }); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-16 Thermal Draft */
  ({ go, goBoth, walkTo, land, cx }) => {
    go('fire', 15.5);
    walkTo('water', 26.0, () => cx('water') > 25.0, 900);
    land('water'); go('water', 28.6);
    goBoth(27.0, 29.0);
  },

  /* S3-17 Obsidian Cannon */
  ({ go, goBoth, enterCannon, land, cx }) => {
    go('water', 21.5); // swims lagoon & arms mid-air cannon C17B
    enterCannon('fire', 5.5, () => cx('fire') > 22.5, 900);
    land('fire');
    go('fire', 26.5); // flips G17 on upper platform
    go('fire', 28.5); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-18 Basalt Phase */
  ({ go, goBoth, hop, land }) => {
    go('fire', 7.5); // triggers timer rune TM18 (6s) -> Moon blocks solid!
    go('fire', 11.5);
    go('water', 8.0); hop('water', 1, 28); land('water');
    go('water', 14.5); hop('water', 1, 24); land('water');
    go('water', 22.0); hop('water', 1, 24); land('water');
    go('fire', 16.5); go('fire', 27.0);
    go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-19 Magma Shield */
  ({ go, goBoth, hop, pushBox, springTo, until, lit, land }) => {
    pushBox('fire', 0, 9.6);
    until(() => lit('B19'), 600);
    springTo('fire', 1.5, 7.5, 14, { holdDir: 0 });
    go('fire', 9.2);
    go('fire', 20.4); hop('fire', 1, 20); land('fire');
    go('fire', 27.0); land('fire');
    springTo('water', 1.5, 7.5, 14, { holdDir: 0 });
    go('water', 20.4); hop('water', 1, 20); land('water');
    go('water', 25.2);
    go('water', 28.5); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-20 Volcanic Inversion */
  ({ go, goBoth, land, until, grav }) => {
    go('water', 6.5); until(() => grav('water') < 0, 200); land('water');
    go('water', 16.5); // flips ceiling lever G20
    go('water', 24.5); until(() => grav('water') > 0, 200); land('water');
    go('fire', 16.0);
    goBoth(27.0, 29.0);
  },

  /* S3-21 Ash Conveyor */
  ({ go, goBoth, until, lit }) => {
    go('water', 1.4); go('fire', 3.5); // Open the cargo gate with either control first.
    until(() => lit('BR21'), 900);
    go('fire', 13.0, { jump: true }); go('fire', 27.0);
    go('water', 17.0, { jump: true }); go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-22 Caldera Crossfire */
  ({ go, goBoth, walkTo, feet, land, cx, lit, until }) => {
    go('fire',14.5); until(()=>lit('CF22'),120);
    walkTo('water',2,()=>feet('water')<11.8,600);
    go('water',6.5);land('water');
    walkTo('water',26,()=>cx('water')>25,900);land('water');
    go('water',27.2);until(()=>lit('G22'),120);
    walkTo('fire',2,()=>feet('fire')<11.8,600);go('fire',6.5);land('fire');
    walkTo('fire',26,()=>cx('fire')>25,900);land('fire');
    go('water',29.5);land('water');go('fire',29.5);land('fire');
    goBoth(27,29);
  },

  /* S3-23 Pyro Launch */
  ({ go, goBoth, enterCannon, feet, land, cx }) => {
    enterCannon('fire', 14.5, () => cx('fire') > 23.0, 800); land('fire');
    go('fire', 27.2);
    enterCannon('water', 8.5, () => cx('water') < 5.5 && feet('water') < 10.5, 800); land('water');
    go('water', 5.2);
    go('water', 15.1); land('water');
    go('fire', 29.5); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-24 Upside-Down Crate */
  ({ go, goBoth, hop, pushBox, until, lit, grav, land }) => {
    pushBox('fire', 0, 8.4);
    until(() => lit('UC24'), 900);
    go('fire', 13.0);
    if (grav('fire') < 0) { go('fire', 19.5); until(() => grav('fire') > 0, 200); land('fire'); }
    go('fire', 12.5); go('fire', 27.0);
    go('water', 7.0); hop('water', 1, 34, { hold: 24 }); land('water');
    go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-25 Smelter Phase */
  ({ go, goBoth, hop, land }) => {
    go('fire', 3.4);
    go('water', 5.8); hop('water', 1, 22, { hold: 12 }); land('water');
    go('water', 8.2); hop('water', 1, 28); land('water');
    go('water', 12.5); hop('water', 1, 24); land('water');
    go('water', 14.6);
    go('fire', 1.4);
    go('water', 21.5); hop('water', 1, 24); land('water'); go('water', 24.0);
    go('fire', 5.8); hop('fire', 1, 22, { hold: 12 }); land('fire');
    go('fire', 8.2); hop('fire', 1, 26); land('fire');
    go('fire', 13.0); hop('fire', 1, 22); land('fire');
    go('fire', 16.5); land('fire'); go('fire', 14.2); go('fire', 27.0);
    go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-26 Thermal Vault */
  ({ go, goBoth, hop, pushBox, until, lit, land, springTo }) => {
    go('water', 1.4);
    pushBox('fire', 0, 7.1);
    until(() => lit('BR26'), 900);
    go('water', 3.0); // turns off updraft & cannon TV26 so both stroll right across!
    go('fire', 9.0); hop('fire', 1, 18); land('fire'); go('fire', 27.0);
    go('water', 9.0); hop('water', 1, 18); land('water'); go('water', 27.0);
    springTo('water', 29.5, 26.2, 11, { holdDir: 0 });
    goBoth(27.5, 25);
  },

  /* S3-27 Obsidian Lock */
  ({ go, goBoth, land, until, grav }) => {
    go('fire', 6.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 9.5);
    go('water', 6.5); until(() => grav('water') < 0, 200); land('water');
    go('water', 19.5); // grabs blue & flips ceiling lever OL27B
    go('water', 23.5); until(() => grav('water') > 0, 200); land('water');
    go('fire', 23.5); until(() => grav('fire') > 0, 200); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-28 Ember Slingshot */
  ({ go, goBoth, walkTo, land, cx }) => {
    go('fire', 16.0);
    walkTo('water', 6.5, () => cx('water') > 23.0, 900); land('water');
    go('water', 23.8); go('water', 26.8);
    go('water', 29.5); land('water');
    go('fire', 27.0);
    goBoth(27.0, 29.0);
  },

  /* S3-29 Lava Labyrinth */
  ({ go, goBoth, portal, walkTo, land, cx }) => {
    portal('fire', 0);
    go('fire', 9.2);
    walkTo('fire', 25.0, () => cx('fire') > 23.5, 800); land('fire');
    go('fire', 21.0); land('fire'); go('fire', 19.0);
    portal('water', 0);
    walkTo('water', 25.0, () => cx('water') > 23.5, 800); land('water');
    go('water', 26.5);
    go('water', 21.0); land('water'); go('water', 13.0);
    go('water', 16.7, { jump: true }); go('water', 29.0); land('water');
    go('fire', 27.0); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-30 Caldera Crown */
  ({ go, goBoth, walkTo, enterCannon, hop, feet, grav, land, until, cx }) => {
    // Water rides left current -> flips onto top ceiling -> flips CN30 -> drops onto mid -> flips G30B
    walkTo('water', 2.0, () => feet('water') < 8.8, 600);
    go('water', 5.0); land('water');
    go('water', 8.5); until(() => grav('water') < 0, 200); land('water');
    go('water', 16.2); // flips ceiling lever CN30!
    go('water', 18.5); until(() => grav('water') > 0, 200); land('water'); // drops onto mid platform (y=15)
    go('water', 19.5); // grabs mid blue & flips G30B!
    // Fire rides left current -> grabs red -> enters cannon (6, 8) -> blasts to right balcony -> flips G30A -> enters cannon (25, 8) -> claims White Crystal!
    walkTo('fire', 2.0, () => feet('fire') < 8.8, 600);
    go('fire', 4.5); land('fire');
    enterCannon('fire', 9.5, () => cx('fire') > 22.0, 800); land('fire');
    go('fire', 24.2); // flips G30A
    enterCannon('fire', 25.5, () => cx('fire') < 18.5 && feet('fire') < 5.5, 800); land('fire');
    go('fire', 16.0); // grabs White Crystal!
    go('fire', 21.0); land('fire'); // drops onto mid? or right!
    go('fire', 13.0); land('fire'); // grabs mid red
    go('fire', 27.0); land('fire');
    go('water', 20.5); hop('water', 1, 50, { hold: 28 }); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-31 Zero-G Atrium */
  ({ go, goBoth, until, grav, land }) => {
    go('fire', 6.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 17.5); // passes fire barrier & flips Z31A
    go('water', 6.5); until(() => grav('water') < 0, 200); land('water');
    go('water', 23.2); // passes water barrier & flips Z31B
    go('water', 24.5); until(() => grav('water') > 0, 200); land('water');
    go('fire', 24.5); until(() => grav('fire') > 0, 200); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-32 Inverted Portal */
  ({ go, goBoth, portal, until, grav, land, hop, lit }) => {
    go('fire', 6.5); until(() => grav('fire') < 0, 200); land('fire');
    portal('fire', 0);
    land('fire');
    go('fire', 22.5); until(() => grav('fire') > 0, 300); land('fire');
    go('fire', 21.0); go('fire', 23.2);
    go('water', 6.5); until(() => grav('water') < 0, 200); land('water');
    portal('water', 0);
    land('water');
    go('water', 22.5); until(() => grav('water') > 0, 300); land('water');
    go('water', 26.5);
    until(() => lit('Post32'), 100);
    hop('fire', -1, 43); land('fire');
    go('fire', 4.0);
    go('water', 29.0); land('water');
    goBoth(4.0, 29.0);
  },

  /* S3-33 Gravity Bridge */
  ({ go, goBoth, until, grav, land }) => {
    go('water', 15.5); // holds button GB33 -> hard-light ceiling bridge solid!
    go('fire', 5.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 25.0); // walks upside-down under hard-light bridge & flips G33!
    go('fire', 26.5); until(() => grav('fire') > 0, 200); land('fire');
    go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-34 Ceiling Mirror */
  ({ go, goBoth, hop, pushBox, until, lit, grav, land }) => {
    pushBox('fire', 0, 8.4); // mirror crate floats up to ceiling -> bounces beam into sensor CM34!
    until(() => lit('CM34'), 600);
    go('fire', 7.0); hop('fire', 1, 32, { hold: 22 }); land('fire');
    go('fire', 27.0);
    go('water', 7.0); hop('water', 1, 32, { hold: 22 }); land('water');
    go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-35 Phase Gravity */
  ({ go, goBoth, springTo, until, grav, land }) => {
    go('water', 5.5); until(() => grav('water') < 0, 200); land('water');
    go('water', 14.8);
    go('fire', 16.0); // flips PG35 ON -> Moon solid!
    go('water', 25.0); // flips ceiling lever G35
    go('water', 26.5); until(() => grav('water') > 0, 200); land('water');
    go('fire', 14.2);
    springTo('fire', 1.5, 4.5, 12, { holdDir: 0 });
    go('fire', 14.8);
    go('water', 28.5);
    go('fire', 23.5); go('fire', 29.5); land('fire');
    goBoth(27.0, 29.0);
  },

  /* S3-36 Spire Slingshot */
  ({ go, goBoth, enterCannon, until, grav, land }) => {
    go('water', 3.5);
    enterCannon('fire', 6.5, () => grav('fire') < 0, 500); land('fire');
    go('fire', 19.2); // grabs red & flips SS36A
    go('fire', 25.5); until(() => grav('fire') > 0, 200); land('fire');
    enterCannon('water', 6.5, () => grav('water') < 0, 500); land('water');
    go('water', 22.2); // grabs blue & flips SS36B
    go('water', 25.5); until(() => grav('water') > 0, 200); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-37 Twin Ceilings */
  ({ go, goBoth, portal, until, grav, land }) => {
    portal('fire', 0);
    go('fire', 9.5); until(() => grav('fire') < 0, 200); land('fire');
    go('water', 6.5); until(() => grav('water') < 0, 200); land('water');
    go('water', 9.5); go('fire', 17.2);
    go('water', 20.5);
    go('fire', 25.5); until(() => grav('fire') > 0, 200); land('fire');
    go('fire', 28.5); land('fire');
    go('water', 24.5); until(() => grav('water') > 0, 200); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-38 Cryo Current */
  ({ go, goBoth, hop, pushBox, until, lit, land }) => {
    pushBox('fire', 0, 8.4);
    until(() => lit('CC38'), 600);
    go('fire', 7.0); hop('fire', 1, 30, { hold: 20 }); land('fire');
    go('fire', 27.0);
    go('water', 7.0); hop('water', 1, 30, { hold: 20 }); land('water');
    go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-39 Orbital Relay */
  ({ go, goBoth, portal, until, grav, land, cx }) => {
    go('water', 3.5);
    portal('fire', 0);
    go('fire', 7.5); until(() => grav('fire') < 0, 200);
    until(() => cx('fire') > 26.0 && grav('fire') > 0, 900, { fire: { dir: 1 } }); land('fire');
    go('fire', 27.2);
    go('fire', 29.8); land('fire');
    portal('water', 0);
    go('water', 7.5); until(() => grav('water') < 0, 200);
    until(() => cx('water') > 26.0 && grav('water') > 0, 900, { water: { dir: 1 } }); land('water');
    go('water', 29.2);
    go('water', 29.8); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-40 Anti-G Cargo */
  ({ go, goBoth, hop, pushBox, springTo, until, lit, land }) => {
    pushBox('fire', 0, 6.4); // pushes crate into stream -> through cargo barrier -> onto gpad -> ceiling stream -> button AG40!
    until(() => lit('AG40'), 900);
    springTo('fire', 5.5, 11.5, 18, { holdDir: 0 }); // jumps cleanly over barrier 7 onto bridge AG40!
    go('fire', 27.0);
    springTo('water', 5.5, 11.5, 18, { holdDir: 0 });
    go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-41 Prism Forcefield */
  ({ go, goBoth, pushBox, springTo, until, lit, land }) => {
    pushBox('fire', 0, 15.5);
    until(() => lit('PF41'), 600);
    springTo('fire', 1.5, 6.5, 15, { holdDir: 0 });
    go('fire', 16.5);
    springTo('water', 1.5, 6.5, 15, { holdDir: 0 });
    go('water', 25.5);
    go('water', 29.0); land('water');
    go('fire', 28.5); land('fire'); goBoth(27.0, 29.0);
  },

  /* S3-42 Pendulum Spire */
  ({ go, goBoth, hop, until, grav, land }) => {
    go('fire', 8.0); hop('fire', 1, 28); land('fire');
    go('water', 2.8); hop('water', 1, 28); land('water');
    until(() => grav('fire') < 0, 500); land('fire');
    go('fire', 21.2);
    go('fire', 25.5); until(() => grav('fire') > 0, 200); land('fire');
    go('water', 16.5);
    goBoth(27.0, 29.0);
  },

  /* S3-43 Chromatic Phase */
  ({ go, goBoth, enterCannon, land, cx, portal, until, plat, T }) => {
    go('fire', 1.5);
    go('water',4.5);
    enterCannon('fire', 5.5, () => cx('fire') > 12.5, 600); land('fire');
    go('fire', 15.2);
    enterCannon('fire', 17.5, () => cx('fire') > 25.0, 600); land('fire');
    go('fire',27.5);
    go('water', 1.5);
    enterCannon('water', 5.5, () => cx('water') > 12.5, 600); land('water');
    go('water', 16.2);
    enterCannon('water', 17.5, () => cx('water') > 25.0, 600); land('water');
    goBoth(27, 29);
    portal('fire', 0); go('fire', 21);
    portal('water', 0); go('water', 24.5);
    until(() => plat(0).x <= 7*T + 0.01, 400);
    go('fire', 6.1); go('water', 26.5);
    until(() => plat(0).x >= 19*T - 0.01, 400);
    go('water', 21); go('fire', 4.5);
    until(() => plat(0).x <= 7*T + 0.01, 400);
    go('water', 2.0); goBoth(4, 2);
  },

  /* S3-44 Weightless Vault */
  ({ go, goBoth, hop, pushBox, until, lit, grav, land, walkTo, feet }) => {
    pushBox('fire', 0, 8.4);
    until(() => lit('WV44'), 600);
    go('fire', 8.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 17.5); // grabs red & flips G44A
    go('water', 7.0); hop('water', 1, 30, { hold: 20 }); land('water');
    go('water', 24.2); // grabs blue & flips G44B
    go('fire', 24.5); until(() => grav('fire') > 0, 200); land('fire');
    go('water', 28.5); until(() => lit('Draft44'), 100);
    walkTo('fire', 29.0, () => feet('fire') < 7.7, 500);
    go('fire', 24.5); land('fire'); goBoth(8.0, 28.5);
  },

  /* S3-45 Spire Zenith */
  ({ go, goBoth, hop, pushBox, walkTo, springTo, enterCannon, until, lit, feet, grav, land, cx }) => {
    pushBox('fire', 0, 8.4); // mirror crate floats up under row 9 -> bounces beam to SZ45 -> freezes moat!
    until(() => lit('SZ45'), 600);
    walkTo('fire', 2.0, () => feet('fire') < 8.8, 600);
    go('fire', 5.5); land('fire');
    go('fire', 8.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 15.2); // flips ceiling lever CN45!
    go('fire', 18.5); until(() => grav('fire') > 0, 200); land('fire'); // drops onto mid (y=15)
    go('fire', 13.0); // grabs mid red
    go('water', 7.0); hop('water', 1, 30, { hold: 20 }); land('water'); // hops over gpad 8 onto frozen moat!
    springTo('water', 21.5, 23.2, 9, { holdDir: 0 });
    go('water', 25.0); // flips G45
    enterCannon('water', 26.5, () => cx('water') < 18.5 && feet('water') < 4.5, 700); land('water');
    go('water', 16.0); // grabs White Crystal!
    go('water', 20.5); land('water'); go('water', 19.0);
    go('fire', 27.0); land('fire');
    go('water', 20.5); hop('water', 1, 45, { hold: 22 }); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-46 Starlight Current */
  ({ go, goBoth, walkTo, fairy, fairyAt, land, cx }) => {
    fairy(0, 10.5, 8.5); fairyAt(0);
    walkTo('fire', 26.0, () => cx('fire') > 24.5, 900); land('fire');
    walkTo('water', 26.0, () => cx('water') > 24.5, 900); land('water');
    fairy(0, 22.5, 8.5); fairyAt(0);
    goBoth(27.0, 29.0);
  },

  /* S3-47 Nebula Phase */
  ({ go, goBoth, hop, fairy, fairyAt, land }) => {
    go('fire', 7.8); hop('fire', 1, 24); land('fire');
    go('fire', 12.5); hop('fire', 1, 22); land('fire'); go('fire', 14.8);
    go('water', 7.8); hop('water', 1, 24); land('water');
    go('water', 12.5); hop('water', 1, 22); land('water'); go('water', 15.7);
    fairy(0, 15.5, 9.5); fairyAt(0);
    go('fire', 21.5); hop('fire', 1, 22); land('fire'); go('fire', 24.2);
    go('water', 21.5); hop('water', 1, 22); land('water'); go('water', 24.2);
    fairy(0, 26.5, 9.5); fairyAt(0);
    goBoth(27.0, 29.0);
  },

  /* S3-48 Void Cannon */
  ({ go, goBoth, enterCannon, fairy, fairyAt, land, cx }) => {
    fairy(0, 7.5, 12.5); fairyAt(0);
    enterCannon('fire', 5.5, () => cx('fire') > 22.5, 700); land('fire');
    go('fire', 26.2);
    go('fire', 28.5); land('fire');
    go('water', 16.0); go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-49 Astral Inversion */
  ({ go, goBoth, fairy, fairyAt, until, grav, land }) => {
    fairy(0, 6.5, 14.5); fairyAt(0);
    go('fire', 6.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 15.5);
    go('fire', 24.5); until(() => grav('fire') > 0, 200); land('fire');
    go('water', 6.5); until(() => grav('water') < 0, 200); land('water');
    go('water', 20.5);
    go('water', 24.5); until(() => grav('water') > 0, 200); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-50 Star-Gate Barrier */
  ({ go, goBoth, portal, fairy, fairyAt, land, hop, lit, until }) => {
    fairy(0, 15.5, 7.5); fairyAt(0);
    portal('fire', 0);
    go('fire', 9.2);
    go('fire', 18.5);
    portal('water', 0);
    go('water', 26.5);
    fairy(0, 23.5, 12.5); fairyAt(0); land('fire');
    go('fire', 11.4); until(() => lit('Dive50&Low50&G50'), 120);
    hop('fire', 1, 29); land('fire'); go('fire', 29);
    go('water', 30.6); land('water');
    goBoth(29.0, 29.0);
  },

  /* S3-51 Cosmic Conveyor */
  ({ go, goBoth, fairy, fairyAt, until, lit }) => {
    go('fire', 3.5); fairy(0, 8.5, 13.5); fairyAt(0);
    until(() => lit('BR51'), 900);
    go('fire', 13.0, { jump: true }); go('fire', 27.0);
    go('water', 17.0, { jump: true }); go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-52 Twin Starlights */
  ({ go, goBoth, enterCannon, fairy, fairyAt, land, cx, portal, until, lit }) => {
    fairy(0, 9.5, 10.5); fairy(1, 22.5, 10.5);
    fairyAt(0); fairyAt(1);
    go('water',4.5);
    enterCannon('fire', 5.5, () => cx('fire') > 12.5, 600); land('fire');
    enterCannon('fire', 17.5, () => cx('fire') > 25.0, 600); land('fire');
    go('fire',27.5);
    fairy(1,25.5,6.5);fairyAt(1);
    enterCannon('water', 5.5, () => cx('water') > 12.5, 600); land('water');
    enterCannon('water', 17.5, () => cx('water') > 25.0, 600); land('water');
    fairy(1,22.5,10.5);fairyAt(1);
    goBoth(27.0, 29.0);
    portal('fire', 0); go('fire', 6.5);
    portal('water', 0); go('water', 4.5);
    fairy(0, 10.5, 2.5); fairy(1, 20.5, 2.5); fairyAt(0); fairyAt(1);
    until(() => lit('Guide52&West52'), 120);
    go('water', 16.5); go('fire', 14.5);
    until(() => lit('Lead52&West52&East52'), 120);
    go('water', 25.5); go('fire', 27);
    goBoth(27, 29);
  },

  /* S3-53 Event Horizon */
  ({ go, goBoth, fairy, fairyAt, until, grav, land }) => {
    fairy(0, 6.5, 13.5); fairyAt(0);
    go('fire', 6.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 25.5); until(() => grav('fire') > 0, 200); land('fire');
    go('water', 6.5); until(() => grav('water') < 0, 200); land('water');
    go('water', 25.5); until(() => grav('water') > 0, 200); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-54 Aurora Beams */
  ({ go, goBoth, hop, pushBox, fairy, fairyAt, until, lit, land }) => {
    fairy(0, 3.5, 11.5); fairyAt(0);
    pushBox('fire', 0, 8.4);
    until(() => lit('FR54'), 600);
    go('fire', 7.0); hop('fire', 1, 30, { hold: 20 }); land('fire'); go('fire', 27.0);
    go('water', 7.0); hop('water', 1, 30, { hold: 20 }); land('water'); go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-55 Gravity Cannonball */
  ({ go, goBoth, hop, pushBox, fairy, fairyAt, until, lit, land }) => {
    fairy(0, 8.5, 14.5); fairyAt(0);
    pushBox('fire', 0, 8.3);
    until(() => lit('BR55'), 900);
    fairy(0, 15.0, 5.0); fairyAt(0);
    go('fire', 9.0); hop('fire', 1, 18); land('fire'); go('fire', 27.0);
    go('water', 9.0); hop('water', 1, 18); land('water'); go('water', 29.0);
    goBoth(27.0, 29.0);
  },

  /* S3-56 Eclipse Drift */
  ({ go, goBoth, portal, fairy, fairyAt, until, grav, land, cx }) => {
    fairy(0, 15.5, 9.5); fairyAt(0);
    portal('fire', 0);
    go('fire', 7.5); until(() => grav('fire') < 0, 200);
    until(() => cx('fire') > 26.0 && grav('fire') > 0, 900, { fire: { dir: 1 } }); land('fire');
    go('fire', 27.2); go('fire', 29.8); land('fire');
    portal('water', 0);
    go('water', 7.5); until(() => grav('water') < 0, 200);
    until(() => cx('water') > 26.0 && grav('water') > 0, 900, { water: { dir: 1 } }); land('water');
    go('water', 29.2); go('water', 29.8); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-57 Polarized Nexus */
  ({ level, go, goBoth, hop, pushBox, enterCannon, fairy, fairyAt, until, lit, feet, land, springTo }) => {
    pushBox('fire', 0, 13.15);
    until(() => lit('GL57'), 600);
    go('water', 24.5);
    fairy(0, 12.5, 14.5); fairyAt(0);
    enterCannon('fire', 12.5, () => feet('fire') < 11.2 && level.fire.onGround, 600);
    go('fire', 10.2); go('fire', 8.0);
    go('fire', 8.5); until(() => lit('Lift57'), 120);
    fairy(0, 25.5, 14.5); fairyAt(0);
    enterCannon('water', 25.5, () => feet('water') < 11.2 && level.water.onGround, 600);
    go('water', 27.4); hop('water', -1, 36); land('water');
    go('water', 21.5); until(() => lit('Pass57'), 120);
    springTo('fire', 5.5, 3.4, 5, { holdDir: 0 });
    go('fire', 2); until(() => lit('Peak57'), 120);
    springTo('water', 23.5, 26, 5, { holdDir: 0 });
    go('water', 29.5); fairy(0, 6.5, 2.5); fairyAt(0);
    until(() => lit('Roof57&Land57'), 160); goBoth(13, 29.5);
  },

  /* S3-58 Chrono Spire */
  ({ level, go, goBoth, hop, enterCannon, until, grav, feet, land }) => {
    go('water', 3.5); go('fire', 1.5);
    enterCannon('fire', 5.5, () => grav('fire') < 0, 600); land('fire');
    go('fire', 20.5); until(() => grav('fire') > 0, 200); land('fire');
    enterCannon('fire', 24.5, () => feet('fire') < 4.5 && level.fire.onGround, 700);
    go('fire', 16.3); go('fire', 11.5);
    go('water', 1.5);
    enterCannon('water', 5.5, () => grav('water') < 0, 600); land('water');
    go('water', 18.5); go('fire', 2);
    go('water', 20.5); until(() => grav('water') > 0, 200); land('water');
    go('fire', 1.55);
    enterCannon('water', 24.5, () => feet('water') < 4.5 && level.water.onGround, 700);
    go('water', 16.3); goBoth(1.6, 29.0);
  },

  /* S3-59 The Astral Gate */
  ({ go, goBoth, hop, pushBox, walkTo, springTo, enterCannon, fairy, fairyAt, until, lit, feet, grav, land, cx }) => {
    fairy(0, 3.5, 13.5); fairy(1, 22.5, 7.5);
    fairyAt(0); fairyAt(1);
    pushBox('fire', 0, 8.4);
    until(() => lit('FR59'), 600);
    walkTo('fire', 2.0, () => feet('fire') < 8.8, 600);
    go('fire', 5.5); land('fire');
    go('fire', 8.5); until(() => grav('fire') < 0, 200); land('fire');
    go('fire', 15.2);
    go('fire', 18.5); until(() => grav('fire') > 0, 200); land('fire');
    go('fire',12.5);until(()=>lit('Belay59'),150);
    go('water', 7.0); hop('water', 1, 30, { hold: 20 }); land('water');
    springTo('water', 21.5, 23.2, 9, { holdDir: 0 });
    go('water', 25.0);
    enterCannon('water', 26.5, () => cx('water') < 18.5 && feet('water') < 4.5, 700); land('water');
    go('water', 16.0);
    go('water', 20.5); land('water'); go('water', 19.0);
    go('fire', 27.0); land('fire');
    go('water', 20.5); hop('water', 1, 45, { hold: 22 }); land('water');
    goBoth(27.0, 29.0);
  },

  /* S3-60 Odyssey Finale */
  ({ go, goBoth, pushBox, walkTo, enterCannon, fairy, fairyAt, until, lit, feet, grav, land, cx }) => {
    fairy(0, 3.5, 13.5); fairy(1, 15.5, 7.5);
    fairyAt(0); fairyAt(1);
    pushBox('fire', 0, 8.4);
    until(() => lit('FR60'), 600);
    walkTo('water', 2.0, () => feet('water') < 8.8, 600);
    go('water', 5.5); land('water');
    go('water', 8.5); until(() => grav('water') < 0, 200); land('water');
    go('water', 15.2);
    go('water', 18.5); until(() => grav('water') > 0, 200); land('water');
    go('water', 19.5);
    walkTo('fire', 2.0, () => feet('fire') < 8.8, 600);
    go('fire', 5.5); land('fire');
    enterCannon('fire', 9.5, () => cx('fire') > 22.0, 800); land('fire');
    go('fire', 25.0);
    fairy(1,23.5,6.5);fairyAt(1);until(()=>lit('Catch60')&&lit('Return60'),150);
    enterCannon('fire', 26.5, () => cx('fire') < 18.5 && feet('fire') < 4.5, 800); land('fire');
    go('fire',16.0);
    fairy(1,5.5,2.5);fairyAt(1);until(()=>lit('K60F&K60W&Catch60&Crest60'),150);
    go('fire',2.3);go('fire',16.0);
    go('water', 12.5);
    fairy(1, 25.5, 2.5); fairyAt(1);
    until(() => lit('K60W&K60F&Bow60&East60'), 160);
    go('fire', 29.0);
    go('water', 29.0); land('water');
    goBoth(29.0, 29.0);
  }
].map(base => api => {
  const {level,go,goBoth,portal,fairy,fairyAt,until,land,lit,grav} = api;
  const d=level.def, n=level.index+1, dock='Dock'+n, star='Astral'+n, first='First'+n;
  const plate=d.ents.find(e=>e.t==='button' && e.id===dock);
  const hand=d.ents.find(e=>e.t==='lever' && e.id===star);
  const two=d.ents.find(e=>e.t==='barrier' && e.id===first);
  if(!plate && !hand && !two) return base(api);
  // Finish the original course first; the upper relay is driven with the
  // same keyboard and fairy-control surface as the base course.
  base({...api,goBoth(xf,xw,options){
    goBoth(xf,xw,options);
    const ring=d.ents.find(e=>e.t==='ring' && e.id===star);
    const pad=d.ents.find(e=>e.t==='gpad' && e.id && e.id.split('&').includes(dock));
    const mate=two?(two.elem==='fire'?'water':'fire'):(plate||hand).only;
    const lead=mate==='fire'?'water':'fire';
    const pi=level.portals.length-2, dx=mate==='fire'?26:28;
    const light=()=>{fairy(0,ring.x+0.5,ring.y+0.5);fairyAt(0);until(()=>lit(star),120);};
    if(two){
      portal(lead,pi); go(lead,11.6); until(()=>lit(first),120);
      if(ring) light();
      go(lead,21.3);
      portal(mate,pi); go(mate,24.8);
      until(()=>lit('Return'+n),120);
      goBoth(lead==='fire'?27:25,lead==='water'?27:25);
    } else {
      if(hand){go(mate,dx+0.6);go(mate,dx-2.2);until(()=>!lit(star),120);}
      else {go(mate,dx+0.5);until(()=>lit(dock),120);}
      portal(lead,pi);
      if(pad){
        if(ring) light();
        go(lead,7.5);until(()=>grav(lead)<0,160);land(lead);
        if([42,48,53,56].includes(n)){
          go(lead,15.5);
          if(n!==48) go(mate,23.5);
          if(ring){fairy(0,20.5,3.5);fairyAt(0);}
        }
        go(lead,22.5);until(()=>grav(lead)>0,160);land(lead);go(lead,24.9);
      } else {
        // Arrive on permanent ground before flipping the two spans.
        go(lead,n===38?18.5:14.6);
        if(ring) light(); else {go(mate,dx+0.6);until(()=>lit(star),120);}
        if(n===38) until(()=>level.plats.some(p=>p.id===star && p.x>=23*api.T-0.1),300);
        go(lead,n===38?27.0:26.0);
      }
      const exit=pad?25:n===38?27:26;
      goBoth(lead==='fire'?exit:dx+0.5,lead==='water'?exit:dx+0.5);
    }
  }});
})
