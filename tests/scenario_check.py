from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8080"

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()
        page.add_init_script("window.localStorage.clear();")
        page.goto(BASE)
        page.wait_for_load_state("networkidle")

        # 1. add two students via real UI
        page.get_by_test_id("student-name-input").fill("홍길동")
        page.get_by_test_id("add-student-btn").click()
        page.get_by_test_id("student-name-input").fill("김영희")
        page.get_by_test_id("add-student-btn").click()

        state = page.evaluate("window.__getState()")
        assert len(state["students"]) == 2, f"학생 2명이어야 함: {state}"
        s1 = state["students"][0]
        s1_id = s1["id"]
        print("[OK] 학생 2명 추가 완료")

        # 2. select sticker and click card 10 times to trigger goal badge
        page.get_by_test_id("sticker-chip-star").click()
        card = page.get_by_test_id(f"student-card-{s1_id}")
        for i in range(10):
            card.click()
        page.wait_for_timeout(200)
        badge = page.get_by_test_id(f"goal-badge-{s1_id}")
        assert badge.is_visible(), "10개 도달 시 축하 배지가 보여야 함"
        print("[OK] 10개 도달 축하 배지 표시 확인")

        # deselect sticker mode (click same chip again) before opening detail
        page.get_by_test_id("sticker-chip-star").click()

        # 3. open detail modal and cancel one sticker
        card.click()
        page.wait_for_selector('[data-testid="detail-modal-overlay"]:not(.hidden)')
        count_before = page.get_by_test_id("breakdown-count-star").inner_text()
        assert count_before == "10", f"모달 내 별 개수는 10이어야 함, 실제: {count_before}"
        page.get_by_test_id("cancel-sticker-btn-star").click()
        count_after = page.get_by_test_id("breakdown-count-star").inner_text()
        assert count_after == "9", f"취소 후 9여야 함, 실제: {count_after}"
        print("[OK] 상세 모달에서 스티커 취소 확인 (10 -> 9)")
        page.locator('[data-action="close-modal"]').click()

        # 4. export JSON download
        with page.expect_download() as dl_info:
            page.get_by_test_id("export-btn").click()
        download = dl_info.value
        assert download.suggested_filename.startswith("praise-sticker-board")
        print("[OK] JSON 내보내기 다운로드 확인:", download.suggested_filename)

        # 5. persistence check via new page in same context
        page2 = context.new_page()
        page2.goto(BASE)
        page2.wait_for_load_state("networkidle")
        state2 = page2.evaluate("window.__getState()")
        assert len(state2["students"]) == 2, "새 페이지에서도 학생 2명 유지되어야 함"
        target = [s for s in state2["students"] if s["id"] == s1_id][0]
        assert target["counts"]["star"] == 9, f"영속성 검증 실패: {target}"
        print("[OK] 새 페이지(localStorage 영속성)에서도 데이터 유지 확인")

        # 6. delete student flow with confirm dialog
        page2.once("dialog", lambda dialog: dialog.accept())
        page2.get_by_test_id(f"delete-student-btn-{s1_id}").click()
        page2.wait_for_timeout(200)
        state3 = page2.evaluate("window.__getState()")
        assert len(state3["students"]) == 1, "삭제 후 학생 1명이어야 함"
        print("[OK] 삭제 confirm 다이얼로그 플로우 확인")

        browser.close()
        print("\n모든 Python 시나리오 통과!")

if __name__ == "__main__":
    main()
