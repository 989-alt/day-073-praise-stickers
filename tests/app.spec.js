const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.clear();
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
});

test('학생을 추가하면 카드가 그리드에 나타난다', async ({ page }) => {
  await page.getByTestId('student-name-input').fill('김민준');
  await page.getByTestId('add-student-btn').click();
  const state = await page.evaluate(() => window.__getState());
  expect(state.students.length).toBe(1);
  expect(state.students[0].name).toBe('김민준');
  await expect(page.getByTestId(`student-name-${state.students[0].id}`)).toHaveText('김민준');
});

test('스티커를 선택하고 학생 카드를 클릭하면 스티커가 부여된다', async ({ page }) => {
  const id = await page.evaluate(() => window.__addStudent('이서연'));
  await page.getByTestId('sticker-chip-star').click();
  await page.getByTestId(`student-card-${id}`).click();
  const state = await page.evaluate(() => window.__getState());
  const student = state.students.find((s) => s.id === id);
  expect(student.counts.star).toBe(1);
  await expect(page.getByTestId(`sticker-count-${id}`)).toHaveText('🏅 1개');
});

test('스티커 10개 도달 시 축하 배지가 표시된다', async ({ page }) => {
  const id = await page.evaluate(() => window.__addStudent('박지호'));
  await page.evaluate((studentId) => {
    for (let i = 0; i < 10; i++) window.__giveSticker(studentId, 'star');
  }, id);
  await expect(page.getByTestId(`goal-badge-${id}`)).toBeVisible();
});

test('학생 카드를 클릭하면(스티커 미선택 상태) 상세 모달이 열리고 종류별 개수를 보여준다', async ({ page }) => {
  const id = await page.evaluate(() => {
    const newId = window.__addStudent('최유진');
    window.__giveSticker(newId, 'heart');
    window.__giveSticker(newId, 'heart');
    return newId;
  });
  await page.getByTestId(`student-card-${id}`).click();
  await expect(page.getByTestId('detail-modal-overlay')).not.toHaveClass(/hidden/);
  await expect(page.getByTestId('breakdown-count-heart')).toHaveText('2');
});

test('학생 삭제 시 confirm 다이얼로그를 수락하면 카드가 사라진다', async ({ page }) => {
  const id = await page.evaluate(() => window.__addStudent('정하은'));
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByTestId(`delete-student-btn-${id}`).click();
  const state = await page.evaluate(() => window.__getState());
  expect(state.students.length).toBe(0);
  await expect(page.getByTestId('empty-state')).toBeVisible();
});

test('정렬을 이름순으로 바꾸면 학생 카드 순서가 이름 가나다순으로 바뀐다', async ({ page }) => {
  await page.evaluate(() => {
    const a = window.__addStudent('하늘');
    const b = window.__addStudent('가온');
    window.__giveSticker(a, 'star');
  });
  await page.getByTestId('sort-select').selectOption('name');
  const names = await page.locator('#student-grid .student-name').allTextContents();
  expect(names).toEqual(['가온', '하늘']);
});

test('전체 리셋 시 학생은 유지되고 스티커 개수만 0으로 초기화된다', async ({ page }) => {
  const id = await page.evaluate(() => {
    const sid = window.__addStudent('오지훈');
    window.__giveSticker(sid, 'trophy');
    return sid;
  });
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByTestId('reset-all-btn').click();
  const state = await page.evaluate(() => window.__getState());
  expect(state.students.length).toBe(1);
  expect(state.students[0].counts.trophy).toBe(0);
});

test('새로고침 후에도 localStorage에 저장된 학생과 스티커 데이터가 유지된다', async ({ page, context }) => {
  await page.evaluate(() => {
    const sid = window.__addStudent('영속테스트');
    window.__giveSticker(sid, 'party');
  });
  const newPage = await context.newPage();
  await newPage.goto('/');
  await newPage.waitForLoadState('networkidle');
  const state = await newPage.evaluate(() => window.__getState());
  expect(state.students.length).toBe(1);
  expect(state.students[0].counts.party).toBe(1);
});
