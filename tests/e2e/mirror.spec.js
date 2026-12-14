import { test, expect } from '@playwright/test';

/** The saved pattern's rows, as text: '10001/00000/...' */
async function pattern(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('motif_pattern_state')).grid
    .map(row => row.join('')).join('/'));
}

async function setSize(page, width, height) {
  for (const [id, value] of [['#gridWidthDisplay', width], ['#gridHeightDisplay', height]]) {
    await page.locator(id).fill(String(value));
    await page.locator(id).press('Enter');
  }
}

/** The middle of a square, in the canvas's own pixels */
async function square(page, row, col, width, height) {
  const box = await page.locator('#editCanvas').boundingBox();
  return { x: (col + 0.5) * box.width / width, y: (row + 0.5) * box.height / height };
}

async function paint(page, row, col, options = {}) {
  await page.locator('#editCanvas').click({ position: await square(page, row, col, 6, 2), ...options });
}

/** Drag the mouse along a row */
async function drag(page, row, cols) {
  const canvas = page.locator('#editCanvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  for (const [i, col] of cols.entries()) {
    const at = await square(page, row, col, 6, 2);
    await page.mouse.move(box.x + at.x, box.y + at.y);
    if (i === 0) await page.mouse.down();
  }
  await page.mouse.up();
}

test.describe('Mirror drawing', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('#key .key-swatch');
    await setSize(page, 6, 2);
  });

  const toggle = (page) => page.getByRole('group', { name: 'Mirror' }).getByRole('checkbox', { name: 'left and right' });
  const line = (page) => page.getByRole('slider', { name: 'Left and right mirror line' });
  const grip = (page, side) => page.getByRole('button', { name: `Add or remove stitches on the ${side}` });
  const rowsToggle = (page) => page.getByRole('checkbox', { name: 'up and down' });
  const rowsLine = (page) => page.getByRole('slider', { name: 'Up and down mirror line' });

  test('mirrors only while it is on, and keeps what it made', async ({ page }) => {
    await paint(page, 1, 0);
    await toggle(page).check();
    await paint(page, 0, 1);
    expect(await pattern(page)).toBe('010010/100000');
    await toggle(page).uncheck();
    await expect(line(page)).toBeHidden();
    await paint(page, 1, 1);
    expect(await pattern(page)).toBe('010010/110000');
  });

  test('a mirrored stroke is one step to undo', async ({ page }) => {
    await toggle(page).check();
    await paint(page, 0, 1);
    await page.locator('#undoBtn').click();
    await expect(page.locator('#undoBtn')).toBeEnabled(); // the resize in beforeEach
    await paint(page, 1, 0);
    expect(await pattern(page)).toBe('000000/100001');
  });

  test('moves its line with the arrow keys, and mirrors nothing off the chart', async ({ page }) => {
    await toggle(page).check();
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 3 and 4');
    await line(page).focus();
    await page.keyboard.press('ArrowLeft');
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'On stitch 4');
    await paint(page, 0, 1);
    await paint(page, 1, 5);
    await paint(page, 1, 2);
    expect(await pattern(page)).toBe('010100/001001');
    await line(page).focus();
    await page.keyboard.press('Home');
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'On stitch 6');
    await page.keyboard.press('End');
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'On stitch 1');
  });

  test('moves its line by dragging', async ({ page }) => {
    await toggle(page).check();
    await line(page).scrollIntoViewIfNeeded();
    const chart = await page.locator('#editCanvas').boundingBox();
    const box = await line(page).boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x - 20, y);
    await page.mouse.move(chart.x + chart.width / 6, y);
    await page.mouse.up();
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 5 and 6');
    await page.mouse.move(chart.x + chart.width * 0.9, y);
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 5 and 6');
    await paint(page, 0, 0);
    expect(await pattern(page)).toBe('110000/000000');
  });

  test('moves its line by touch', async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || !isMobile, 'Touch emulation is Chromium-only here');
    await toggle(page).check();
    await line(page).scrollIntoViewIfNeeded();
    const chart = await page.locator('#editCanvas').boundingBox();
    const box = await line(page).boundingBox();
    const y = box.y + box.height / 2;
    const touch = await page.context().newCDPSession(page);
    const send = (type, x) => touch.send('Input.dispatchTouchEvent',
      { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    const from = box.x + box.width / 2;
    const to = chart.x + chart.width / 6;
    await send('touchStart', from);
    for (let i = 1; i <= 5; i++) await send('touchMove', from + (to - from) * i / 5);
    await send('touchEnd');
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 5 and 6');
  });

  test('keeps its line on the same stitches through resizing and undo', async ({ page }) => {
    await toggle(page).check();
    await paint(page, 0, 1);
    // Numbered from the right: stitches added on the left leave the numbers alone
    await grip(page, 'left').press('ArrowLeft');
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 3 and 4');
    await grip(page, 'right').press('ArrowRight');
    await grip(page, 'right').press('ArrowRight');
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 5 and 6');
    for (let i = 0; i < 3; i++) await page.locator('#undoBtn').click();
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 3 and 4');
    await page.locator('#redoBtn').click();
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 3 and 4');
    await setSize(page, 11, 2);
    expect(await pattern(page)).toMatch(/^0*10010*\/0*$/);
    const row = (await pattern(page)).split('/')[0];
    const right = row.length - row.indexOf('1');
    await expect(line(page)).toHaveAttribute('aria-valuetext', `Between stitches ${right - 2} and ${right - 1}`);
  });

  test('undoing a stroke leaves a moved line where it is', async ({ page }) => {
    await toggle(page).check();
    await paint(page, 0, 1);
    await line(page).press('ArrowLeft');
    await page.locator('#undoBtn').click();
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'On stitch 4');
  });

  test('Centre the line shows once the line is elsewhere', async ({ page }) => {
    const centre = page.getByRole('button', { name: 'Centre the line' });
    await toggle(page).check();
    await expect(centre).toBeHidden();
    await line(page).press('ArrowRight');
    await centre.click();
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 3 and 4');
    await expect(line(page)).toBeFocused();
    await expect(centre).toBeHidden();
  });

  test('remembers its line when off and after a reload', async ({ page }) => {
    await toggle(page).check();
    await line(page).press('ArrowLeft');
    await toggle(page).uncheck();
    await page.reload();
    await page.waitForSelector('#key .key-swatch');
    await expect(toggle(page)).not.toBeChecked();
    await toggle(page).check();
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'On stitch 4');
  });

  test('a damaged saved line goes to the middle', async ({ page }) => {
    await toggle(page).check();
    for (const bad of ['<b>', 1.5, null]) {
      await page.evaluate((value) => {
        const state = JSON.parse(localStorage.getItem('motif_pattern_state'));
        localStorage.setItem('motif_pattern_state', JSON.stringify({ ...state, mirrorAxis: value }));
      }, bad);
      await page.reload();
      await page.waitForSelector('#key .key-swatch');
      await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 3 and 4');
    }
  });

  test('leaves the shortcuts working when the checkbox has focus', async ({ page }) => {
    await toggle(page).focus();
    await page.keyboard.press('Space');
    await expect(toggle(page)).toBeChecked();
    await paint(page, 0, 1);
    await toggle(page).focus();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
    await expect(page.locator('#redoBtn')).toBeEnabled();
  });

  test('a stroke can cross the line, painting or erasing', async ({ page, isMobile }) => {
    test.skip(isMobile, 'A drag scrolls on a touch screen');
    await toggle(page).check();
    await drag(page, 0, [1, 2, 3, 4]);
    expect(await pattern(page)).toBe('011110/000000');
    await paint(page, 1, 2);
    await drag(page, 1, [2, 3]);
    expect(await pattern(page)).toBe('011110/000000');
  });

  test('an erasing stroke leaves its own mirror images alone', async ({ page, isMobile }) => {
    test.skip(isMobile, 'A drag scrolls on a touch screen');
    await paint(page, 0, 1);
    await paint(page, 0, 4);
    await toggle(page).check();
    await drag(page, 0, [1, 2, 3, 4]);
    expect(await pattern(page)).toBe('001100/000000');
  });

  test('Shift pressed during a stroke erases the mirror image too', async ({ page, isMobile }) => {
    test.skip(isMobile, 'A drag scrolls on a touch screen');
    await toggle(page).check();
    const canvas = page.locator('#editCanvas');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    const go = async (col) => {
      const at = await square(page, 0, col, 6, 2);
      await page.mouse.move(box.x + at.x, box.y + at.y);
    };
    await go(2);
    await page.mouse.down();
    await page.keyboard.down('Shift');
    await go(3);
    await page.mouse.up();
    await page.keyboard.up('Shift');
    expect(await pattern(page)).toBe('000000/000000');
  });

  for (const back of ['undo', 'growing again', 'growing again after a reload']) {
    for (const [side, shrink, grow, key, start, edge] of [
      ['right', 'ArrowLeft', 'ArrowRight', 'End', 'On stitch 1', 'On stitch 1'],
      ['left', 'ArrowRight', 'ArrowLeft', 'Home', 'On stitch 6', 'On stitch 5'],
    ]) {
      test(`the line comes back to stitches taken from the ${side}, by ${back}`, async ({ page }) => {
        await toggle(page).check();
        await line(page).press(key);
        await expect(line(page)).toHaveAttribute('aria-valuetext', start);
        await grip(page, side).press(shrink);
        await expect(line(page)).toHaveAttribute('aria-valuetext', edge);
        if (back === 'undo') {
          await page.locator('#undoBtn').click();
        } else {
          if (back.endsWith('reload')) {
            await page.reload();
            await page.waitForSelector('#key .key-swatch');
          }
          await grip(page, side).press(grow);
        }
        await expect(line(page)).toHaveAttribute('aria-valuetext', start);
      });
    }
  }

  for (const mirror of ['on', 'off']) {
    test(`undoing an import brings the line back, with the mirror ${mirror}`, async ({ page }) => {
      await toggle(page).check();
      await line(page).press('ArrowLeft');
      if (mirror === 'off') await toggle(page).uncheck();
      await page.locator('#navbarImportJsonInput').setInputFiles({
        name: 'wide.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({
          version: 1,
          grid: { width: 31, height: 2, aspectRatio: 1, cells: [Array(31).fill(0), Array(31).fill(0)] },
          colors: { background: '#ffffff', pattern: ['#000000'] },
        })),
      });
      await expect(page.locator('#gridWidthDisplay')).toHaveValue('31');
      await toggle(page).check();
      await expect(line(page)).toHaveAttribute('aria-valuetext', 'On stitch 16');
      await page.locator('#undoBtn').click();
      await expect(line(page)).toHaveAttribute('aria-valuetext', 'On stitch 4');
      await page.locator('#redoBtn').click();
      await expect(line(page)).toHaveAttribute('aria-valuetext', 'On stitch 16');
    });
  }

  test('mirrors up and down, and to four squares with both on', async ({ page }) => {
    await rowsToggle(page).check();
    await expect(line(page)).toBeHidden();
    await paint(page, 0, 1);
    expect(await pattern(page)).toBe('010000/010000');
    await toggle(page).check();
    await paint(page, 0, 0);
    expect(await pattern(page)).toBe('110001/110001');
    await rowsToggle(page).uncheck();
    await expect(rowsLine(page)).toBeHidden();
    await paint(page, 1, 2);
    expect(await pattern(page)).toBe('110001/111101');
  });

  test('moves the up and down line with the keys, rows numbered from the bottom', async ({ page }) => {
    await rowsToggle(page).check();
    await expect(rowsLine(page)).toHaveAttribute('aria-valuetext', 'Between rows 1 and 2');
    await rowsLine(page).press('ArrowUp');
    await expect(rowsLine(page)).toHaveAttribute('aria-valuetext', 'On row 2');
    await expect(rowsLine(page)).toHaveAttribute('aria-valuenow', '2');
    await paint(page, 0, 1);
    await paint(page, 1, 2);
    expect(await pattern(page)).toBe('010000/001000');
    await rowsLine(page).press('Home');
    await expect(rowsLine(page)).toHaveAttribute('aria-valuetext', 'On row 1');
    await rowsLine(page).press('End');
    await expect(rowsLine(page)).toHaveAttribute('aria-valuetext', 'On row 2');
  });

  test('moves the up and down line by dragging', async ({ page }) => {
    await rowsToggle(page).check();
    await rowsLine(page).scrollIntoViewIfNeeded();
    const chart = await page.locator('#editCanvas').boundingBox();
    const box = await rowsLine(page).boundingBox();
    const x = box.x + box.width / 2;
    await page.mouse.move(x, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, chart.y + chart.height / 4);
    await page.mouse.up();
    await expect(rowsLine(page)).toHaveAttribute('aria-valuetext', 'On row 2');
  });

  test('keeps the up and down line on its rows through resizing from the top, and undo', async ({ page }) => {
    await rowsToggle(page).check();
    await rowsLine(page).press('ArrowUp');
    const top = page.getByRole('button', { name: 'Add or remove rows at the top' });
    await top.press('ArrowUp');
    await expect(page.locator('#gridHeightDisplay')).toHaveValue('3');
    await expect(rowsLine(page)).toHaveAttribute('aria-valuetext', 'On row 2');
    await page.locator('#undoBtn').click();
    await expect(page.locator('#gridHeightDisplay')).toHaveValue('2');
    await expect(rowsLine(page)).toHaveAttribute('aria-valuetext', 'On row 2');
  });

  test('Centre the lines centres both, and both are remembered after a reload', async ({ page }) => {
    await toggle(page).check();
    await rowsToggle(page).check();
    await line(page).press('ArrowLeft');
    await rowsLine(page).press('ArrowDown');
    await page.reload();
    await page.waitForSelector('#key .key-swatch');
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'On stitch 4');
    await expect(rowsLine(page)).toHaveAttribute('aria-valuetext', 'On row 1');
    await page.getByRole('button', { name: 'Centre the lines' }).click();
    await expect(line(page)).toHaveAttribute('aria-valuetext', 'Between stitches 3 and 4');
    await expect(rowsLine(page)).toHaveAttribute('aria-valuetext', 'Between rows 1 and 2');
    await expect(line(page)).toBeFocused();
  });

  test('undo and redo are saved', async ({ page }) => {
    await paint(page, 0, 1);
    await page.locator('#undoBtn').click();
    expect(await pattern(page)).toBe('000000/000000');
    await page.locator('#redoBtn').click();
    expect(await pattern(page)).toBe('010000/000000');
  });
});
