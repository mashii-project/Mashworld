import * as THREE from 'three';
import { BLOCK_TYPES, CRAFTING_RECIPES, blockKey, targetPlacePos } from '/shared/blocks.js';

export function setupBlocks(game) {
  const scene = game.scene;
  const blocksGroup = new THREE.Group();
  scene.add(blocksGroup);

  const blockMeshes = new Map();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const materials = {};
  for (const [k, v] of Object.entries(BLOCK_TYPES)) {
    materials[k] = new THREE.MeshLambertMaterial({
      color: v.color,
      transparent: !!v.transparent,
      opacity: v.opacity || 1.0
    });
  }

  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true });
  const ghostMesh = new THREE.Mesh(boxGeo, ghostMat);
  ghostMesh.visible = false;
  scene.add(ghostMesh);

  let selectedType = 'wood';
  let menuOpen = false;

  function addBlockMesh(b) {
    const key = blockKey(b.x, b.y, b.z);
    if (blockMeshes.has(key)) return;
    const mat = materials[b.type] || materials.wood;
    const m = new THREE.Mesh(boxGeo, mat);
    m.position.set(b.x, b.y + 0.5, b.z);
    blocksGroup.add(m);
    blockMeshes.set(key, m);
  }

  function removeBlockMesh(pos) {
    const key = blockKey(pos.x, pos.y, pos.z);
    const m = blockMeshes.get(key);
    if (m) {
      blocksGroup.remove(m);
      blockMeshes.delete(key);
    }
  }

  const attach = setInterval(() => {
    const s = game.net && game.net.socket;
    if (!s) return;
    clearInterval(attach);
    s.on('block:placed', (b) => addBlockMesh(b));
    s.on('block:broken', (p) => removeBlockMesh(p));
  }, 200);

  const shortcutBtn = document.createElement('button');
  shortcutBtn.innerHTML = '🛠️';
  shortcutBtn.title = 'Crafting & Bangun Blok';
  shortcutBtn.style.cssText = 'position:fixed;bottom:88px;right:16px;z-index:25;width:44px;height:44px;border-radius:50%;background:#8b5cf6;border:2px solid #fff;color:#fff;font-size:20px;cursor:pointer;display:none;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(0,0,0,.4);touch-action:none';
  document.body.appendChild(shortcutBtn);

  const uiWrap = document.createElement('div');
  uiWrap.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:25;display:none;background:rgba(15,23,42,.92);border:2px solid #8b5cf6;border-radius:14px;padding:6px 12px;gap:6px;align-items:center;color:#fff;font:700 13px system-ui,sans-serif;box-shadow:0 4px 20px rgba(0,0,0,.5)';

  for (const [k, v] of Object.entries(BLOCK_TYPES)) {
    const b = document.createElement('button');
    b.textContent = v.name;
    b.dataset.type = k;
    b.style.cssText = `background:#${v.color.toString(16).padStart(6, '0')};color:#000;border:2px solid transparent;border-radius:8px;padding:5px 8px;cursor:pointer;font-weight:bold`;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      selectedType = k;
      updateUI();
    });
    uiWrap.appendChild(b);
  }

  const btnPlace = document.createElement('button');
  btnPlace.textContent = 'PASANG (B)';
  btnPlace.style.cssText = 'background:#22c55e;color:#fff;border:none;border-radius:8px;padding:6px 10px;cursor:pointer';
  btnPlace.addEventListener('pointerdown', (e) => { e.preventDefault(); doPlace(); });

  const btnBreak = document.createElement('button');
  btnBreak.textContent = 'HANCURKAN (X)';
  btnBreak.style.cssText = 'background:#ef4444;color:#fff;border:none;border-radius:8px;padding:6px 10px;cursor:pointer';
  btnBreak.addEventListener('pointerdown', (e) => { e.preventDefault(); doBreak(); });

  const btnCraft = document.createElement('button');
  btnCraft.textContent = 'RESEP (C)';
  btnCraft.style.cssText = 'background:#8b5cf6;color:#fff;border:none;border-radius:8px;padding:6px 10px;cursor:pointer';
  btnCraft.addEventListener('pointerdown', (e) => { e.preventDefault(); toggleCraftMenu(); });

  const btnClose = document.createElement('button');
  btnClose.textContent = 'Tutup';
  btnClose.style.cssText = 'background:rgba(255,255,255,.2);color:#fff;border:none;border-radius:8px;padding:6px 8px;cursor:pointer';
  btnClose.addEventListener('pointerdown', (e) => { e.preventDefault(); toggleToolbar(false); });

  uiWrap.append(btnPlace, btnBreak, btnCraft, btnClose);
  document.body.appendChild(uiWrap);

  const craftModal = document.createElement('div');
  craftModal.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:35;display:none;background:rgba(15,23,42,.96);border:2px solid #a855f7;border-radius:16px;padding:16px 20px;max-width:340px;color:#fff;font:13px system-ui,sans-serif;box-shadow:0 8px 32px rgba(0,0,0,.6)';
  const cTitle = document.createElement('div');
  cTitle.innerHTML = '<b>Menu Crafting Blok</b> <span style="float:right;cursor:pointer;padding:2px 6px;background:rgba(255,255,255,.1);border-radius:4px" id="close-craft">Tutup</span>';
  craftModal.appendChild(cTitle);
  const cList = document.createElement('div');
  cList.style.cssText = 'margin-top:10px;display:flex;flex-direction:column;gap:8px';
  craftModal.appendChild(cList);
  document.body.appendChild(craftModal);

  craftModal.querySelector('#close-craft').addEventListener('pointerdown', () => { craftModal.style.display = 'none'; });

  function renderCraftList() {
    cList.innerHTML = '';
    CRAFTING_RECIPES.forEach((r, idx) => {
      const row = document.createElement('div');
      row.style.cssText = 'background:rgba(255,255,255,.08);padding:8px;border-radius:8px;display:flex;justify-content:space-between;align-items:center';
      row.innerHTML = `<div><b>${r.desc}</b><br><small style="color:#facc15">Biaya: Rp ${r.cost}</small></div>`;
      const btn = document.createElement('button');
      btn.textContent = 'Buat';
      btn.style.cssText = 'background:#a855f7;color:#fff;border:none;padding:5px 10px;border-radius:6px;cursor:pointer';
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (game.net && game.net.socket) {
          game.net.socket.emit('block:craft', idx, (res) => {
            if (res && res.ok) {
              if (game.ui) game.ui.toast(`Berhasil membuat ${res.count} ${BLOCK_TYPES[res.out].name}!`);
            } else if (res) {
              if (game.ui) game.ui.toast(res.error || 'Gagal crafting');
            }
          });
        }
      });
      row.appendChild(btn);
      cList.appendChild(row);
    });
  }

  function toggleToolbar(show) {
    menuOpen = (show !== undefined) ? show : !menuOpen;
    uiWrap.style.display = menuOpen ? 'flex' : 'none';
    shortcutBtn.style.background = menuOpen ? '#22c55e' : '#8b5cf6';
    updateUI();
  }

  function toggleCraftMenu() {
    renderCraftList();
    craftModal.style.display = craftModal.style.display === 'block' ? 'none' : 'block';
  }

  shortcutBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    toggleToolbar();
  });

  function updateUI() {
    uiWrap.querySelectorAll('[data-type]').forEach((btn) => {
      btn.style.border = btn.dataset.type === selectedType ? '2px solid #fff' : '2px solid transparent';
    });
  }

  function doPlace() {
    const p = game.player;
    if (!p || !game.net || !game.net.socket) return;
    const tgt = targetPlacePos(p.pos.x, p.pos.y, p.pos.z, p.heading);
    game.net.socket.emit('block:place', { ...tgt, type: selectedType }, (res) => {
      if (res && !res.ok && game.ui) game.ui.toast(res.error);
    });
  }

  function doBreak() {
    const p = game.player;
    if (!p || !game.net || !game.net.socket) return;
    const tgt = targetPlacePos(p.pos.x, p.pos.y, p.pos.z, p.heading);
    game.net.socket.emit('block:break', tgt, (res) => {
      if (res && !res.ok && game.ui) game.ui.toast(res.error);
    });
  }

  window.addEventListener('keydown', (e) => {
    const t = e.target && e.target.tagName;
    if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA') return;
    if (e.code === 'KeyB') {
      if (!menuOpen) toggleToolbar(true);
      doPlace();
    }
    if (e.code === 'KeyX') doBreak();
    if (e.code === 'KeyC') toggleCraftMenu();
  });

  const originalFrame = game.frame.bind(game);
  game.frame = () => {
    const p = game.player;
    const playing = game.mode === 'play' && p && !p.driving && !p.riding;
    shortcutBtn.style.display = playing ? 'flex' : 'none';
    if (!playing && menuOpen) toggleToolbar(false);

    if (playing && menuOpen) {
      const tgt = targetPlacePos(p.pos.x, p.pos.y, p.pos.z, p.heading);
      ghostMesh.position.set(tgt.x, tgt.y + 0.5, tgt.z);
      ghostMesh.visible = true;
    } else {
      ghostMesh.visible = false;
    }

    originalFrame();
  };
}
