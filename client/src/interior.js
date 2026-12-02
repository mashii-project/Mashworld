// Part 1: rumah dapat dimasuki (pintu otomatis + interior sederhana)
// Tambahkan setelah buildNature() di World: pintu & interior untuk 4 rumah pertama.
export const ENTERABLE = 4;
export function buildInteriors(group, scene) {
  const doorMat = new THREE.MeshBasicMaterial({color:0x2b3345});
  const floorMat = new THREE.MeshLambertMaterial({color:0xb98a5a});
  const wallMat = new THREE.MeshLambertMaterial({color:0xf2e6d0});
  const furnMat = new THREE.MeshLambertMaterial({color:0x8a5a44});
  const lampMat = new THREE.MeshBasicMaterial({color:0xfff2c0});
  const list = [];
  for (let i=0;i<ENTERABLE;i++) {
    const b = BUILDINGS.filter(x=>x.kind==='house')[i];
    if (!b) continue;
    const g = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(b.w-1,0.2,b.d-1), floorMat);
    floor.position.set(b.x,0.15,b.z);
    const back = new THREE.Mesh(new THREE.BoxGeometry(b.w-1,2.4,0.2), wallMat);
    back.position.set(b.x,1.4,b.z-b.d/2+0.6);
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.2,2.4,b.d-1), wallMat);
    left.position.set(b.x-b.w/2+0.6,1.4,b.z);
    const right = left.clone(); right.position.x = b.x+b.w/2-0.6;
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.4,0.7,0.8), furnMat);
    table.position.set(b.x,0.55,b.z);
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(1.8,0.5,0.7), furnMat);
    sofa.position.set(b.x-1.5,0.45,b.z+1.2);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.6,0.4,2.2), furnMat);
    bed.position.set(b.x+1.5,0.4,b.z-1.2);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.25,8,6), lampMat);
    lamp.position.set(b.x,2.2,b.z);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.4,2.2,0.15), doorMat);
    door.position.set(b.x,1.1,b.z+b.d/2-0.05);
    g.add(floor,back,left,right,table,sofa,bed,lamp,door);
    group.add(g);
    list.push({x:b.x,z:b.z,door:{x:b.x,z:b.z+b.d/2-0.05},open:false});
  }
  return list;
}
