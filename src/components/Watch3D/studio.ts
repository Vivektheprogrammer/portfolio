import * as THREE from 'three';

/** Polished metal only looks like metal when it has softboxes to reflect. */
export function createStudioEnvironment(gl: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const room = new THREE.Scene();
  const disposables: { dispose: () => void }[] = [];
  const panel = (w: number, h: number, at: [number, number, number], power: number, tint = '#ffffff') => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(tint).multiplyScalar(power),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
    disposables.push(geo, mat);
  };
  const shellGeo = new THREE.SphereGeometry(30, 32, 16);
  const shellMat = new THREE.MeshBasicMaterial({ color: '#23272e', side: THREE.BackSide });
  room.add(new THREE.Mesh(shellGeo, shellMat));
  disposables.push(shellGeo, shellMat);

  // Mirrored front/back so the watch reads the same whichever way it is turned
  [1, -1].forEach((s) => {
    panel(12, 5, [-3 * s, 7, 11 * s], 4.2);
    panel(3, 13, [11 * s, 1, 7 * s], 3.2, '#fff1dc');
    panel(2, 12, [-12 * s, -1, 6 * s], 2.6, '#dbe9ff');
    panel(9, 1.6, [2 * s, -9, 8 * s], 1.6);
    panel(9, 7, [1.5 * s, 0.5, 16 * s], 0.62); // Fill behind the viewer, for surfaces seen square-on
  });
  panel(14, 14, [0, 14, 0], 2.2);

  const pmrem = new THREE.PMREMGenerator(gl);
  const target = pmrem.fromScene(room, 0.015);
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());
  return target;
}
