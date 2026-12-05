import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";

export function createStarMesh(scene: Scene, name: string) {
  const starMesh = new Mesh(name, scene);
  const data = new VertexData();
  const vertices = [0, 0, .24, 0, 0, -.24];
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 ? .53 : 1.22;
    vertices.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
  }
  const indices: number[] = [];
  for (let i = 0; i < 10; i++) indices.push(0, 2 + (i + 1) % 10, 2 + i, 1, 2 + i, 2 + (i + 1) % 10);
  data.positions = vertices;
  data.indices = indices;
  data.normals = [];
  VertexData.ComputeNormals(vertices, indices, data.normals);
  data.applyToMesh(starMesh);
  return starMesh;
}
