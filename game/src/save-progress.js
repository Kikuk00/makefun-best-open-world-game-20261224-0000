// Bellward Atlas — save/load in localStorage plus the upgrade shop rules. Coins earned from
// tasks buy swift shoes (faster walking), a vehicle boost coil, and spare bell-keys. Saving is
// automatic after tasks, tolls and purchases; a corrupt or absent save simply starts fresh.

const SAVE_KEY = 'bellward-atlas-save-v1';

export const UPGRADES = [
  { id: 'shoes', name: 'Swift Shoes', icon: '👟', cost: 120, max: 3,
    blurb: '+12% walking and sprint speed per pair.' },
  { id: 'boost', name: 'Boost Coil', icon: '🌀', cost: 150, max: 3,
    blurb: '+15% vehicle top speed per coil. Hold Shift to boost.' },
  { id: 'bellkey', name: 'Bell-Key', icon: '🗝', cost: 80, max: 99,
    blurb: 'Press Q to toll the Great Bell early and turn a district now.' },
];

export function freshProgress() {
  return {
    coins: 40, bellKeys: 1, shoes: 0, boost: 0,
    bellsRung: [], tasksDone: [], storyStep: 0, tolls: 0, distanceMetres: 0,
  };
}

export function loadProgress() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return freshProgress();
    const parsed = JSON.parse(raw);
    return { ...freshProgress(), ...parsed };
  } catch {
    return freshProgress();
  }
}

export function saveProgress(progress) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // Private windows may refuse storage; the session still plays.
  }
}

export function clearProgress() {
  try { window.localStorage.removeItem(SAVE_KEY); } catch { /* nothing to clear */ }
}

/** Try to buy upgrade slot 0..2; returns a message for the HUD either way. */
export function buyUpgrade(progress, slot) {
  const upgrade = UPGRADES[slot];
  if (!upgrade) return '';
  const owned = upgrade.id === 'bellkey' ? progress.bellKeys : progress[upgrade.id];
  if (owned >= upgrade.max) return `${upgrade.name} is already at its best.`;
  if (progress.coins < upgrade.cost) return `Need ${upgrade.cost} coins for ${upgrade.name} (you have ${progress.coins}).`;
  progress.coins -= upgrade.cost;
  if (upgrade.id === 'bellkey') progress.bellKeys += 1;
  else progress[upgrade.id] += 1;
  saveProgress(progress);
  return `Bought ${upgrade.name}. ${upgrade.blurb}`;
}
