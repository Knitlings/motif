// ============================================
// MIRROR DRAWING
// ============================================
//
// The mirror's line is kept as the sum of a column and the column it is mirrored to, so it
// moves in half stitches: an even sum runs through a stitch, an odd one between two.

import { Utils } from '../utils.js';

/** The line through the middle of the chart */
export function centreAxis(width) {
    return width - 1;
}

/** Keep the line on the chart, no nearer the edge than the middle of the first or last stitch */
export function clampAxis(axis, width) {
    return Utils.clamp(axis, 0, 2 * (width - 1));
}

/**
 * The column a stitch is mirrored to
 * @returns {number|null} null when that is off the chart
 */
export function mirrorColumn(col, axis, width) {
    const mirrored = axis - col;
    return mirrored >= 0 && mirrored < width ? mirrored : null;
}

/** Where the line is, as a fraction of the chart's width */
export function axisPosition(axis, width) {
    return (axis + 1) / 2 / width;
}

/** The line nearest to a fraction of the chart's width */
export function axisAt(position, width) {
    return clampAxis(Math.round(position * width * 2) - 1, width);
}

/** Where the line is, in words; stitches are numbered from the right, as on the chart */
export function describeAxis(axis, width) {
    const number = (col) => width - col;
    if (axis % 2 === 0) return `On stitch ${number(axis / 2)}`;
    return `Between stitches ${number((axis + 1) / 2)} and ${number((axis - 1) / 2)}`;
}
