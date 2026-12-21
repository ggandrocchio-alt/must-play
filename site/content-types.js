(function (root) {
  'use strict';

  // Exact Metacritic slugs in the current snapshot. A subtitle, a short
  // playtime, and words like "pack", "episode" or "edition" are not signals.
  // Keep independently playable releases and base-game bundles in the list.
  // References for distinctions: developer/publisher download and add-on listings
  // (e.g. Steam DLC 2778580, 2138330, 225340; the 2014 Left Behind release
  // predates the 2015 standalone re-release; Nintendo identifies Torna as standalone).
  const confirmedAddOnSlugs = new Set(`
    age-of-empires-ii-the-conquerors-expansion
    age-of-empires-iii-the-asian-dynasties
    age-of-empires-iii-the-warchiefs
    age-of-mythology-retold-immortal-pillars
    age-of-mythology-the-titans
    alan-wake-ii-night-springs-expansion
    alan-wake-the-writer
    anarchy-online-shadowlands
    animal-crossing-new-horizons-happy-home-paradise
    assassins-creed-origins-the-curse-of-the-pharaohs
    baldurs-gate-ii-throne-of-bhaal
    battlefield-1942-the-road-to-rome
    battlefield-3-armored-kill
    battlefield-3-back-to-karkand
    battlefield-bad-company-2-vietnam
    bioshock-2-minervas-den
    bioshock-infinite-burial-at-sea-episode-two
    bloodborne-the-old-hunters
    borderlands-2-captain-scarlett-and-her-pirates-b
    borderlands-2-mr-torgue-s-campaign-of-carnage
    borderlands-2-tiny-tinas-assault-on-dragon-keep
    borderlands-the-secret-armory-of-general-knoxx
    borderlands-the-zombie-island-of-dr-ned
    call-of-duty-united-offensive
    captain-toad-treasure-tracker-special-episode
    cities-skylines-natural-disaster
    civilization-iii-conquests
    command-and-conquer-generals-zero-hour
    command-and-conquer-red-alert-2-yuris-reveng
    crusader-kings-ii-the-old-gods
    crusader-kings-iii-roads-to-power
    crusader-kings-iii-royal-court
    cuphead-in-the-delicious-last-course
    cyberpunk-2077-phantom-liberty
    dark-souls-2-crown-of-the-sunken-king
    dark-souls-artorias-of-the-abyss
    dark-souls-ii-crown-of-the-ivory-king
    dark-souls-iii-the-ringed-city
    dave-the-diver-in-the-jungle
    dead-cells-return-to-castlevania
    destiny-2-forsaken
    destiny-2-the-final-shape
    destiny-2-the-witch-queen
    destiny-the-taken-king
    diablo-ii-lord-of-destruction
    diablo-iii-reaper-of-souls
    diablo-iv-lord-of-hatred
    diablo-iv-vessel-of-hatred
    dragon-age-origins-awakening
    elden-ring-shadow-of-the-erdtree
    europa-universalis-iv-conquest-of-paradise
    europa-universalis-iv-wealth-of-nations
    everquest-gates-of-discord
    everquest-ii-echoes-of-faydwer
    everquest-ii-rise-of-kunark
    everquest-omens-of-war
    everquest-the-planes-of-power
    everquest-the-ruins-of-kunark
    everquest-the-scars-of-velious
    everquest-the-shadows-of-luclin
    fallout-3-broken-steel
    fallout-3-point-lookout
    fallout-new-vegas-old-world-blues
    final-fantasy-vii-remake-intergrade-episode
    final-fantasy-xi-treasures-of-aht-urhgan
    final-fantasy-xiv-endwalker
    final-fantasy-xiv-heavensward
    final-fantasy-xiv-shadowbringers
    final-fantasy-xiv-stormblood
    fire-emblem-fates-revelation
    forza-horizon-2-storm-island
    forza-horizon-3-blizzard-mountain
    forza-horizon-3-hot-wheels
    forza-horizon-5-hot-wheels
    gears-5-hivebusters
    ghost-of-tsushima-iki-island
    god-of-war-ragnarok-valhalla
    grand-theft-auto-iv-the-ballad-of-gay-tony
    grand-theft-auto-iv-the-lost-and-damned
    guild-wars-2-end-of-dragons
    guild-wars-2-heart-of-thorns
    guild-wars-2-path-of-fire
    halo-2-multiplayer-map-pack
    horizon-forbidden-west-burning-shores
    horizon-zero-dawn-the-frozen-wilds
    kingdom-come-deliverance-ii-mysteria-ecclesiae
    lies-of-p-overture
    mario-kart-8-deluxe-booster-course-pass-wave-3
    mario-kart-8-deluxe-booster-course-pass-wave-4
    mario-kart-8-dlc-pack-1
    mario-kart-8-dlc-pack-2
    marvel-cosmic-invasion-the-siege-of-castle-doom
    mass-effect-2-lair-of-the-shadow-broker
    mass-effect-2-overlord
    mass-effect-3-citadel
    medieval-ii-total-war-kingdoms
    monster-hunter-rise-sunbreak
    monster-hunter-world-iceborne
    neverwinter-nights-2-mask-of-the-betrayer
    neverwinter-nights-hordes-of-the-underdark
    outer-wilds-echoes-of-the-eye
    overcooked-2-surf-n-turf
    red-dead-redemption-undead-nightmare-pack
    remnant-from-the-ashes-swamps-of-corsus
    remnant-ii-the-awakened-king
    resident-evil-4-separate-ways
    rock-band-rivals
    sid-meiers-civilization-iv-beyond-the-sword
    sid-meiers-civilization-iv-warlords
    sid-meiers-civilization-v-brave-new-world
    sid-meiers-civilization-v-gods-and-kings
    sid-meiers-civilization-vi-gathering-storm
    splatoon-2-octo-expansion
    star-wars-pinball-balance-of-the-force
    star-wars-pinball-heroes-within
    star-wars-pinball-the-force-awakens
    starcraft-ii-heart-of-the-swarm
    stellaris-utopia
    the-binding-of-isaac-afterbirth
    the-binding-of-isaac-afterbirth-plus
    the-binding-of-isaac-repentance-plus-online
    the-elder-scrolls-iii-bloodmoon
    the-elder-scrolls-iii-tribunal
    the-elder-scrolls-iv-knights-of-the-nine
    the-elder-scrolls-iv-shivering-isles
    the-elder-scrolls-online-dragonhold
    the-elder-scrolls-online-elsweyr
    the-elder-scrolls-online-necrom
    the-elder-scrolls-online-summerset
    the-elder-scrolls-v-skyrim-dragonborn
    the-last-of-us-left-behind
    the-legend-of-zelda-breath-of-the-wild-the
    the-sims-2-university
    the-sims-3-into-the-future
    the-sims-3-world-adventures
    the-sims-4-cats-and-dogs
    the-sims-4-cottage-living
    the-sims-4-discover-university
    the-sims-4-eco-lifestyle
    the-sims-4-growing-together
    the-sims-4-island-living
    the-sims-4-realm-of-magic
    the-sims-4-seasons
    the-sims-4-snowy-escape
    the-sims-4-werewolves
    the-sims-hot-date
    the-sims-livin-large
    the-sims-makin-magic
    the-witcher-3-wild-hunt-blood-and-wine
    the-witcher-3-wild-hunt-hearts-of-stone
    titan-quest-immortal-throne
    tom-clancys-ghost-recon-desert-siege
    tom-clancys-ghost-recon-island-thunder
    total-war-three-kingdoms-a-world-betrayed
    total-war-three-kingdoms-mandate-of-heaven
    total-war-warhammer-ii-curse-of-the-vampire-coast
    total-war-warhammer-ii-rise-of-the-tomb-kings
    total-war-warhammer-iii-forge-of-the-chaos-dwarfs
    warcraft-iii-the-frozen-throne
    warhammer-40-000-dawn-of-war-winter-assault
    warhammer-40000-rogue-trader-void-shadows
    world-of-warcraft-cataclysm
    world-of-warcraft-dragonflight
    world-of-warcraft-legion
    world-of-warcraft-midnight
    world-of-warcraft-mists-of-pandaria
    world-of-warcraft-shadowlands
    world-of-warcraft-the-burning-crusade
    world-of-warcraft-the-war-within
    world-of-warcraft-warlords-of-draenor
    world-of-warcraft-wrath-of-the-lich-king
    xcom-2-war-of-the-chosen
    xcom-enemy-within-expansion
    xenoblade-chronicles-3-expansion-pass-wave-4
  `.trim().split(/\s+/));

  const explicitAddOnTypes = new Set([
    'dlc', 'add-on', 'addon', 'add on', 'expansion', 'expansion pack', 'downloadable content'
  ]);
  const explicitStandaloneTypes = new Set([
    'base game', 'standalone', 'standalone expansion', 'remake', 'remaster', 'bundle',
    'compilation', 'complete edition', 'definitive edition'
  ]);
  function normalize(value) {
    return typeof value === 'string' ? value.trim().toLowerCase().replace(/_/g, ' ') : '';
  }
  function isAddOn(game) {
    if (!game || typeof game !== 'object') return false;
    if (game.standalone === true) return false;
    const type = normalize(game.contentType || game.releaseType);
    if (explicitStandaloneTypes.has(type)) return false;
    if (explicitAddOnTypes.has(type) || game.isDlc === true) return true;
    // Steam is only trusted for its specific DLC type, not for HLTB-derived genre/title fields.
    if (game.steam && normalize(game.steam.type) === 'dlc') return true;
    return confirmedAddOnSlugs.has(game.slug);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = isAddOn;
  if (root) root.isAddOn = isAddOn;
})(typeof window !== 'undefined' ? window : null);
