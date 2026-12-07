interface DrawnNode {
  readonly type?: unknown;
  readonly children?: readonly unknown[];
}

export interface TreeDrawing {
  readonly limbs: number;
  readonly ellipses: number;
}

function hostTypesOf(node: unknown): string[] {
  if (typeof node !== 'object' || node === null) {
    return [];
  }

  const { type, children = [] } = node as DrawnNode;
  const own = typeof type === 'string' ? [type] : [];

  return [...own, ...children.flatMap(hostTypesOf)];
}

export function drawingOf(image: unknown): TreeDrawing {
  const types = hostTypesOf(image);

  return {
    limbs: types.filter((type) => type === 'RNSVGLine').length,
    ellipses: types.filter((type) => type === 'RNSVGEllipse').length,
  };
}
