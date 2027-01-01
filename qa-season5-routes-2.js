'use strict';
// One recorded clear per room: every crystal, no falls, under par. Each letter is a pair of inputs held for (number) sixtieths
// of a second: (fire * 6 + water) from 'a', where each hero is 0 left, 1 still, 2 right, +3 with jump held. A jump that was up
// a moment before counts as a new press, in the air as well: that is a dash or a glide.
// Made by qa-season5-record.cjs, which mostly moves one hero at a time, so real pairs should beat these times comfortably.
module.exports = {
  /* Lean on the Wind */
  16: 'n63z4l7i2777z4n516z27h129l14il81g10k24l397n514n21z22n38j7g5l26k12l14il38h100t38bt28b5t38bt27h132j14gj75t24bt27b14z24t14b5t2423b6t24z1214n64z416z4j85gj63k4j14gj38i14k14l38il52il37n1424n23n14h189l14il67~22r28l9',
  /* Up You Go */
  17: 'gj4524n39n53t38bt33b10z22n42l40j24gj24g4l26k48j4h30t14bt22b554t14bt38b5t26z12l40g5l26k12i5k14l24g20j14g21i14l38j16k4j38gj54l14il54k4i14l7i7l16k31b2',
  /* Ring the Bell */
  18: 'b438n28n516z22t24btn13l24il43il49k22il14g5z2423l38i5k14l38il47j16k4t14bt32n14h340t14bt26z22n41b17h1297n277n27j24gj41gj69k4j24l414n32n5t5316}4k2il69',
  /* Kite Pip */
  19: 'n33b14n20h37947l49k4i28l27k14j4l14il81il537n44h253b107t3326z4n14t7b27t47j26k12g5l7i27k14j24g5k14j24i5l7i34j16k31g5k14j48gj47g5k14j30n5t14bt25j26k18j18gj47x7u4t27bt47z14t4w14ew9v14t14b11',
  /* The Windmill */
  20: 'n47n5h32b1414n19n1016z40bt14b8n26n14b16nn8bt4z24bt14n8bt62z4t16z4n5l51k22il47j26k4g14h91k24j23l38il33h650l65il37g1424n59nn961n43z22bt754h35t29h267t14bt31j14gj71h660l14il60x14ux9fx16u5t6',
  /* Balancing Act */
  21: 'i13j49l26k4l24il46j38gj17g5n57n34z22n46n14t44z22n24n1424n34n5b5t14bt2914n25n36t24bt47b41h59gj30h8g8n14b45t53bt10b14t14bt17g5j60l26k4l26k8i14t14bt12b5z22n24j24gj11g14j24l23t29b5z2439k14l2424n15i14l37i416~21lil37',
  /* Headwind */
  22: 'n13b5g14o24314n12t26z32n29n5t38z22bt29b5l7i27k24l13k22il29g5j26k34gj29g5t7b13z2430t16z4k14j52l16k4t47b14h192k22gj69k22gj82k4v16w4t18bt49',
  /* Clockwork Swing */
  23: 'il39t2437n8b14n95n7h18l51i14z1459z47n426z177n47n21b1424n34l397n13b14n95n7h18l39j14gj43n1424n14n537j43g5t7b21t2423t14bt43b14j47g5j7g13t2423t14bt3938n47h31j14gj63t16z31b5t38n14b9t18b5t24bt11b4n6t24bt28s5t9bt30',
  /* Catapult Crew */
  24: 'b30h838n53b14t38bt61bt51b5z46t4j47l16k4i5g18j29k24h21l14il22n72n29l47k22il80k4l26k414n32b14n1223z29h20338n66g24k14j32b19t38bt28bt14b8n14n19t26z12t14bt38n14g5j24gj21l7i4l26k12g5l7i18j38gj20k26gj53t14bt32q14k8il69',
  /* Storm Front */
  25: 'av14ew147k2i5k46j4l14il10i1424t14b5z464k24l2314n48t4l33i9j53n1261i32l25il8847b5l16k31g5k14l42t26z4n5z14247m4g13n525n37i28l25il74|7y4z35t23',
  /* Crosswinds */
  26: 'b22h30l14il101k4i5h25b14t38bt28g14b5z46t23i5g5h24i9l25il80b15t49bt41c5i6',
  /* Feather and Stone */
  27: 'il14g8i18l7i21t14bt19b17z1429g5l16k40j13z2432i5g5l55k24j4h6062n45b14g35j55k7g14l7i23l24j23l14il55k14j4h60l71k4l7i447b101h7924n47n47l61il47',
  /* Rope Bridge */
  28: 'il85il45il44j38gj47k4g538n56z4k14l30g5l24j23l16k4i5t31b1043n57n21t4314n51b14j24l23h122k50gj2il14i16g8il70j16k4g5z24t23b5z24t26b4t7b23t71z4l47',
  /* The Long Glide */
  29: 'bt47l14il6538n42b14t3034n414n26h16i13l49il23k74l103i557n43b1443b1477o199',
  /* Baron Bluster */
  30: 'bt5114n43l7i31k14j64gj47i14j7g31j16k40g4j4kl12hk3j2k50l218h428n14n25z2423j38gj105gj47g5j67k24g5l38il56il26g5i4l4k2j10khk2l2k69l21j231h42b5t8bt14b27t16z31l38il105il85k4l24j4l16k23g5j14gj49gj26k22il47g8j4k2l10khk3jk51l218h428n14n2bt75z4t26z1638n64n50n50n47v24dv34d53431p636d14j41gj57gjgj14g14'
};
