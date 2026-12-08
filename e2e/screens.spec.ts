import { expect, type Page, test } from '@playwright/test';

// 화면 상태 확인 + 제출용 스크린숏(docs/screenshots/<뷰포트>-<장면>.png)
const shot = (page: Page, name: string) =>
  page.screenshot({
    path: `docs/screenshots/${test.info().project.name}-${name}.png`,
    fullPage: true,
    animations: 'disabled',
  });

const search = (page: Page) => page.getByRole('button', { name: '가까운 지점 검색' }).click();
const resultsHeading = (page: Page) => page.locator('#results-heading');

test('검색 전: 전체 10개 지점과 상세 링크', async ({ page }) => {
  await page.goto('/');
  await expect(resultsHeading(page)).toHaveText('전체 지점 10곳');
  await expect(page.locator('li h3 a[href^="/clinics/c"]')).toHaveCount(10);
  await shot(page, '01-home');
});

test('S1 강남 3km: 5곳 가까운 순', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: '강남 기준점' }).check();
  await page.getByText('3km', { exact: true }).click();
  await search(page);
  await expect(resultsHeading(page)).toHaveText('강남 기준점 기준 5곳, 가까운 순');
  const names = await page.locator('ol h3 a').allTextContents();
  expect(names).toEqual(['강남점', '역삼점', '교대점', '서초점', '선릉점']);
  await shot(page, '02-results');
});

test('결과 없음(S3 서울역 1km 피부과)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: '서울역 기준점' }).check();
  await page.getByText('1km', { exact: true }).click();
  await page.getByLabel('진료과').selectOption('피부과');
  await search(page);
  await expect(page.getByText('조건에 맞는 지점이 없습니다.')).toBeVisible();
  await shot(page, '03-empty');
});

test('S7 위치 권한 거절 → 기준 위치로 검색', async ({ page, context }) => {
  await context.clearPermissions(); // 위치 권한 없음 = 거절
  await page.goto('/');
  await page.getByRole('radio', { name: /현재 위치/ }).check();
  await search(page);
  await expect(page.getByRole('alert').filter({ hasText: '위치 권한이 거절되어' })).toBeVisible();
  await expect(page.getByRole('radio', { name: '강남 기준점' })).toBeFocused();
  await shot(page, '04-geo-denied');
  await page.getByRole('radio', { name: '홍대 기준점' }).check();
  await search(page);
  await expect(resultsHeading(page)).toContainText('홍대 기준점 기준');
});

test('현재 위치 허용 시 좌표로 검색', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 37.4979, longitude: 127.0276 });
  await page.goto('/');
  await page.getByRole('radio', { name: /현재 위치/ }).check();
  await search(page);
  await expect(resultsHeading(page)).toHaveText('현재 위치 기준 5곳, 가까운 순');
});

test('S8 검색 API 실패 → 오류 안내와 다시 시도', async ({ page }) => {
  await page.route('**/api/clinics/search**', route => route.fulfill({ status: 500, body: '{}' }));
  await page.goto('/');
  await search(page);
  await expect(
    page.getByRole('alert').filter({ hasText: '검색 결과를 불러오지 못했습니다.' })
  ).toBeVisible();
  await shot(page, '05-error');
  await page.unroute('**/api/clinics/search**');
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(resultsHeading(page)).toContainText('가까운 순');
});

test('키보드만으로 검색', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: '강남 기준점' }).focus();
  await page.keyboard.press('ArrowDown'); // 서울역 기준점
  await page.getByRole('button', { name: '가까운 지점 검색' }).focus();
  await page.keyboard.press('Enter');
  await expect(resultsHeading(page)).toContainText('서울역 기준점 기준');
});

test('상세: 주소·운영시간·진료과·주차·FAQ', async ({ page }) => {
  await page.goto('/clinics/c01');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('업폴 데모클리닉 강남점 (가상)');
  await expect(
    page.getByText('서울특별시 강남구 강남 가상지점 C01 (실제 주소 아님)')
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: '자주 묻는 질문' })).toBeVisible();
  await shot(page, '06-detail');
});

test('S6 없는 지점 상세 페이지는 404', async ({ page }) => {
  const res = await page.goto('/clinics/c99');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: '찾는 지점이 없습니다' })).toBeVisible();
  await shot(page, '07-not-found');
});

// 모바일에서는 결과가 검색 조건 아래로 밀려 있어, 검색 후 결과로 옮겨 가야 한다.
test('검색 후 결과 제목이 화면 안에 보이고 포커스를 받는다', async ({ page }) => {
  await page.goto('/');
  await search(page);
  await expect(resultsHeading(page)).toContainText('가까운 순');
  await expect(resultsHeading(page)).toBeFocused();
  await expect(resultsHeading(page)).toBeInViewport();
});

test('지도 점에 마우스를 올리면 목록의 같은 지점이 강조된다', async ({ page }) => {
  await page.goto('/');
  await search(page);
  await expect(resultsHeading(page)).toContainText('가까운 순');
  await page.locator('a[aria-label="교대점 상세 보기"]').hover();
  await expect(page.locator('li[data-active] h3')).toHaveText('교대점');
});
