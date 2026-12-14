// ============================================
// MIRROR DRAWING
// ============================================
//
// There are two mirrors: left and right, across a line between stitches (columns), and up and
// down, across a line between rows. Each line is kept as the sum of a stitch (or row) and the
// one it is mirrored to, so it moves in half stitches: an even sum runs through a stitch, an
// odd one between two. `size` is the chart's width for stitches and its height for rows.

import { Utils } from '../utils.js';

/** The line through the middle of the chart */
export function centreAxis(size) {
    return size - 1;
}

/** Keep the line on the chart, no nearer the edge than the middle of the first or last stitch */
export function clampAxis(axis, size) {
    return Utils.clamp(axis, 0, 2 * (size - 1));
}

/**
 * The stitch (or row) one is mirrored to
 * @returns {number|null} null when that is off the chart
 */
export function mirrorAcross(index, axis, size) {
    const mirrored = axis - index;
    return mirrored >= 0 && mirrored < size ? mirrored : null;
}

/**
 * The squares a stitch is mirrored to, itself first. With both mirrors on, that is up to four.
 * @param {{rowAxis: number|null, colAxis: number|null, width: number, height: number}} mirrors
 *   - The lines of the mirrors that are on, null for one that is off
 * @returns {{row: number, col: number}[]|null} null when it is mirrored nowhere (off the chart, or
 *   no mirror on). A stitch on a line is its own mirror image there, and is listed once.
 */
export function mirrorCells(row, col, { rowAxis, colAxis, width, height }) {
    const mirroredRow = rowAxis === null ? null : mirrorAcross(row, rowAxis, height);
    const mirroredCol = colAxis === null ? null : mirrorAcross(col, colAxis, width);
    if (mirroredRow === null && mirroredCol === null) return null;
    const rows = [...new Set([row, mirroredRow ?? row])];
    const cols = [...new Set([col, mirroredCol ?? col])];
    return rows.flatMap(r => cols.map(c => ({ row: r, col: c })));
}

/** Where the line is, as a fraction of the chart's width (or height) */
export function axisPosition(axis, size) {
    return (axis + 1) / 2 / size;
}

/** The line nearest to a fraction of the chart's width (or height) */
export function axisAt(position, size) {
    return clampAxis(Math.round(position * size * 2) - 1, size);
}

/**
 * Where the line is, in words. Stitches are numbered from the right and rows from the bottom,
 * as on the chart.
 * @param {'stitch'|'row'} unit
 */
export function describeAxis(axis, size, unit = 'stitch') {
    const number = (index) => size - index;
    const plural = unit === 'stitch' ? 'stitches' : 'rows';
    if (axis % 2 === 0) return `On ${unit} ${number(axis / 2)}`;
    return `Between ${plural} ${number((axis + 1) / 2)} and ${number((axis - 1) / 2)}`;
}
