import { Game } from './game.js';
import { addSound } from './sound.js';
import { setupPhase7 } from './phase7.js';
import { setupEconomy } from './economy.js';
import { setupMissions } from './mission.js';
import { setupSeats } from './seats.js';
import { setupHeli } from './heli.js';
import { setupVehicleControls } from './vehicle-controls.js';
import { installAnimeGuard } from './anime.js';
import { setupVrm } from './vrm.js';
import { setupWorld2 } from './world2.js';
import { setupForest } from './forest.js';

const NAME = 'Mash World';
const showError = (e) => {
  const box = document.getElementById('err');
  if (box) box.textContent += String((e && e.stack) || e) + '\n';
};

function rename() {
  document.title = NAME;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) {
    if (/anime\s*city(\s*online)?/i.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/anime\s*city(\s*online)?/gi, NAME);
  }
}
try {
  rename();
  setTimeout(rename, 500);
  setTimeout(rename, 2000);
  new MutationObserver(() => rename()).observe(document.body, { childList: true, subtree: true });
} catch (e) { showError(e); }

let game = null;
try {
  game = new Game(document.getElementById('app'));
} catch (e) {
  showError(e);
}

if (game) {
  try { installAnimeGuard(game.renderer); } catch (e) { showError(e); }
  try { setupVrm(game); } catch (e) { showError(e); }
  let sound = null;
  try { sound = addSound(game); } catch (e) { showError(e); }
  try { setupPhase7(game, sound); } catch (e) { showError(e); }
  try { setupEconomy(game, sound); } catch (e) { showError(e); }
  try { setupMissions(game); } catch (e) { showError(e); }
  try { setupSeats(game); } catch (e) { showError(e); }
  try { setupHeli(game); } catch (e) { showError(e); }
  try { setupVehicleControls(game); } catch (e) { showError(e); }
try { setupWorld2(game); } catch (e) { showError(e); }
  try { setupForest(game); } catch (e) { showError(e); }
  game.start();
}
