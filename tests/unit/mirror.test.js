import { describe, it, expect } from 'vitest';
import { centreAxis, clampAxis, mirrorColumn, axisPosition, axisAt, describeAxis } from '../../src/core/mirror.js';
import { resizeGrid, resizeGridFromEdge } from '../../src/core/grid.js';

describe('mirror line', () => {
    it('mirrors across the middle of an even and an odd width', () => {
        expect(mirrorColumn(1, centreAxis(4), 4)).toBe(2);
        expect(mirrorColumn(1, centreAxis(5), 5)).toBe(3);
        expect(mirrorColumn(2, centreAxis(5), 5)).toBe(2);
    });

    it('mirrors nothing off the chart', () => {
        expect(mirrorColumn(4, 2, 6)).toBeNull();
        expect(mirrorColumn(0, 8, 6)).toBeNull();
        expect(mirrorColumn(0, 2, 6)).toBe(2);
    });

    it('stays on the chart', () => {
        expect(clampAxis(-3, 6)).toBe(0);
        expect(clampAxis(99, 6)).toBe(10);
    });

    it('finds the line nearest to a place, and the place of a line', () => {
        for (let axis = 0; axis <= 10; axis++) {
            expect(axisAt(axisPosition(axis, 6), 6)).toBe(axis);
        }
        expect(axisPosition(centreAxis(7), 7)).toBe(0.5);
        expect(axisAt(-1, 6)).toBe(0);
        expect(axisAt(2, 6)).toBe(10);
    });

    it('says where it is, numbered from the right', () => {
        expect(describeAxis(4, 5)).toBe('On stitch 3');
        expect(describeAxis(5, 6)).toBe('Between stitches 3 and 4');
    });
});

describe('resizing says how far the content moved', () => {
    const params = { grid: [[0, 1, 0], [0, 0, 0]], gridWidth: 3, gridHeight: 2 };

    it.each([['left', 2, 2], ['left', -1, -1], ['right', 2, 0], ['top', 1, 0], ['bottom', 1, 0]])(
        'from the %s by %i', (direction, delta, shiftX) => {
            expect(resizeGridFromEdge({ ...params, direction, delta }).shiftX).toBe(shiftX);
        });

    it('by size', () => {
        expect(resizeGrid({ ...params, newWidth: 7, newHeight: 2 }).shiftX).toBe(2);
    });
});
