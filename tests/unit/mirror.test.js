import { describe, it, expect } from 'vitest';
import { centreAxis, clampAxis, mirrorAcross, mirrorCells, axisPosition, axisAt, describeAxis } from '../../src/core/mirror.js';
import { resizeGrid, resizeGridFromEdge } from '../../src/core/grid.js';

describe('mirror line', () => {
    it('mirrors across the middle of an even and an odd width', () => {
        expect(mirrorAcross(1, centreAxis(4), 4)).toBe(2);
        expect(mirrorAcross(1, centreAxis(5), 5)).toBe(3);
        expect(mirrorAcross(2, centreAxis(5), 5)).toBe(2);
    });

    it('mirrors nothing off the chart', () => {
        expect(mirrorAcross(4, 2, 6)).toBeNull();
        expect(mirrorAcross(0, 8, 6)).toBeNull();
        expect(mirrorAcross(0, 2, 6)).toBe(2);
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

    it('says where it is in rows, numbered from the bottom', () => {
        expect(describeAxis(0, 4, 'row')).toBe('On row 4');
        expect(describeAxis(3, 4, 'row')).toBe('Between rows 2 and 3');
    });
});

describe('mirror images', () => {
    const chart = { width: 6, height: 4 };
    const cells = (row, col, axes) => {
        const found = mirrorCells(row, col, { ...chart, ...axes });
        return found && found.map(({ row: r, col: c }) => `${r},${c}`);
    };

    it('mirrors nowhere with both mirrors off', () => {
        expect(cells(0, 1, { colAxis: null, rowAxis: null })).toBeNull();
    });

    it('mirrors left and right, or up and down', () => {
        expect(cells(0, 1, { colAxis: 5, rowAxis: null })).toEqual(['0,1', '0,4']);
        expect(cells(0, 1, { colAxis: null, rowAxis: 3 })).toEqual(['0,1', '3,1']);
    });

    it('mirrors to four squares with both on', () => {
        expect(cells(0, 1, { colAxis: 5, rowAxis: 3 })).toEqual(['0,1', '0,4', '3,1', '3,4']);
    });

    it('lists a square on a line once', () => {
        expect(cells(1, 2, { colAxis: 4, rowAxis: 3 })).toEqual(['1,2', '2,2']);
        expect(cells(1, 2, { colAxis: 4, rowAxis: null })).toEqual(['1,2']);
    });

    it('leaves out what is off the chart, the other mirror still working', () => {
        expect(cells(0, 4, { colAxis: 2, rowAxis: 3 })).toEqual(['0,4', '3,4']);
        expect(cells(0, 4, { colAxis: 2, rowAxis: null })).toBeNull();
    });
});

describe('resizing says how far the content moved', () => {
    const params = { grid: [[0, 1, 0], [0, 0, 0]], gridWidth: 3, gridHeight: 2 };

    it.each([['left', 2, 2, 0], ['left', -1, -1, 0], ['right', 2, 0, 0], ['top', 1, 0, 1], ['bottom', 1, 0, 0]])(
        'from the %s by %i', (direction, delta, shiftX, shiftY) => {
            const result = resizeGridFromEdge({ ...params, direction, delta });
            expect([result.shiftX, result.shiftY]).toEqual([shiftX, shiftY]);
        });

    it('by size', () => {
        const result = resizeGrid({ ...params, newWidth: 7, newHeight: 6 });
        expect([result.shiftX, result.shiftY]).toEqual([2, 2]);
    });
});
