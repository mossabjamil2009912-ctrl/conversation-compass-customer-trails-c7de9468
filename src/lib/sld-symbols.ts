// Shared unframed vector geometry for PDF and editable DXF.
export type Segment = [number, number, number, number];
export function gridSymbol(x: number, y: number, scale = 1): Segment[] {
  const paths: Segment[] = [[0, 0, -22, 70], [0, 0, 22, 70], [-22, 70, 22, 70], [-12, 24, 12, 24], [-17, 44, 17, 44], [-28, 16, 28, 16], [-34, 32, 34, 32], [-12, 24, 17, 44], [12, 24, -17, 44], [-17, 44, 22, 70], [17, 44, -22, 70], [-28, 16, -28, 23], [28, 16, 28, 23], [-34, 32, -34, 39], [34, 32, 34, 39]];
  return paths.map(([a, b, c, d]) => [x + a * scale, y + b * scale, x + c * scale, y + d * scale]);
}
export function loadSymbol(x: number, y: number, scale = 1): Segment[] {
  const paths: Segment[] = [[-35, 25, 0, 0], [0, 0, 35, 25], [-28, 20, -28, 65], [28, 20, 28, 65], [-28, 65, 28, 65], [-7, 65, -7, 43], [-7, 43, 7, 43], [7, 43, 7, 65], [-20, 30, -11, 30], [-11, 30, -11, 40], [-11, 40, -20, 40], [-20, 40, -20, 30], [11, 30, 20, 30], [20, 30, 20, 40], [20, 40, 11, 40], [11, 40, 11, 30], [2, 17, -4, 27], [-4, 27, 4, 27], [4, 27, -2, 37]];
  return paths.map(([a, b, c, d]) => [x + a * scale, y + b * scale, x + c * scale, y + d * scale]);
}