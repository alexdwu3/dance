import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  Shape,
  ShapeGeometry,
  Mesh,
  MeshBasicMaterial,
} from "three";
const canvas = document.querySelector("canvas")!;
const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 10),
  scene = new Scene();
camera.position.z = 2;
const star = new Shape();
star.moveTo(0, 1);
star.quadraticCurveTo(0.05, 0.05, 0.75, 0);
star.quadraticCurveTo(0.05, -0.05, 0, -1);
star.quadraticCurveTo(-0.05, -0.05, -0.75, 0);
star.quadraticCurveTo(-0.05, 0.05, 0, 1);
const geometry = new ShapeGeometry(star);
const stars = Array.from({ length: 36 }, (_, i) => {
  const m = new Mesh(geometry, new MeshBasicMaterial({ transparent: true }));
  m.position.set(Math.cos(i * 22.8) * 0.93, Math.sin(i * 22.8) * 0.87, 0);
  scene.add(m);
  return m;
});
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let frame = 0;
function draw(t = 0) {
  cancelAnimationFrame(frame);
  if (canvas.width !== innerWidth || canvas.height !== innerHeight)
    renderer.setSize(innerWidth, innerHeight, false);
  stars.forEach((m, i) => {
    const shine = Math.pow(0.5 + 0.5 * Math.sin(t * 0.0017 + i * 8), 6);
    const size = (i % 5 ? 10 : 29) * shine + 1;
    m.rotation.z = 0.2;
    m.scale.set(size / innerWidth, size / innerHeight, 1);
    m.material.opacity = shine;
  });
  renderer.render(scene, camera);
  if (!reduce.matches) frame = requestAnimationFrame(draw);
}
window.addEventListener("resize", () => draw());
reduce.onchange = () => draw();
draw();
