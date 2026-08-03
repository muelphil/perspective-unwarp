export interface Point {
  x: number;
  y: number;
}

export interface Quadrilateral extends Array<Point> {
  0: Point;
  1: Point;
  2: Point;
  3: Point;
}

export function createQuad(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): Quadrilateral {
  const quad: Quadrilateral = [{ x: x0, y: y0 }, { x: x1, y: y1 }, { x: x2, y: y2 }, { x: x3, y: y3 }];
  return quad;
}

export function cloneQuad(quad: Quadrilateral): Quadrilateral {
  return [
    { x: quad[0].x, y: quad[0].y },
    { x: quad[1].x, y: quad[1].y },
    { x: quad[2].x, y: quad[2].y },
    { x: quad[3].x, y: quad[3].y }
  ];
}

export type AppView = 'upload' | 'edit' | 'preview';

export interface ImageInfo {
  dataUrl: string;
  format: 'png' | 'jpeg';
  width: number;
  height: number;
  fileName?: string;
}

export interface ExportState {
  loading: boolean;
  progress: number;
  resultUrl: string | null;
}
