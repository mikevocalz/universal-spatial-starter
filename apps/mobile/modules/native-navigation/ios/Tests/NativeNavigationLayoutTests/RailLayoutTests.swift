import XCTest
@testable import NativeNavigationLayout

final class RailLayoutTests: XCTestCase {
  private let item = RailMetrics.collapsedItemHeight

  func testMenuSitsTwentyAboveTheBottomInset() {
    let layout = RailLayout.resolve(height: 800, safeTop: 0, safeBottom: 34, itemCount: 5, itemHeight: item, hasMenu: true)
    let menuBottom = layout.menuOffset.map { $0 + RailMetrics.menuSize }
    XCTAssertEqual(menuBottom, 800 - 34 - 20)
  }

  func testPrimaryGroupEndsFortyAboveTheMenu() throws {
    let layout = RailLayout.resolve(height: 800, safeTop: 0, safeBottom: 34, itemCount: 5, itemHeight: item, hasMenu: true)
    let menuTop = try XCTUnwrap(layout.menuOffset)
    let lastBottom = try XCTUnwrap(layout.itemOffsets.last) + item
    XCTAssertEqual(menuTop - lastBottom, 40)
  }

  func testGroupIsBottomAlignedAndContiguous() {
    let layout = RailLayout.resolve(height: 800, safeTop: 0, safeBottom: 0, itemCount: 3, itemHeight: item, hasMenu: true)
    let gaps = zip(layout.itemOffsets, layout.itemOffsets.dropFirst()).map { $1 - ($0 + item) }
    XCTAssertEqual(gaps, [RailMetrics.itemSpacing, RailMetrics.itemSpacing])
    XCTAssertGreaterThan(layout.itemOffsets[0], 20)
    XCTAssertFalse(layout.overflows)
  }

  func testWithoutMenuTheGroupTakesTheMenuSlot() throws {
    let layout = RailLayout.resolve(height: 800, safeTop: 0, safeBottom: 20, itemCount: 5, itemHeight: item, hasMenu: false)
    XCTAssertNil(layout.menuOffset)
    XCTAssertEqual(try XCTUnwrap(layout.itemOffsets.last) + item, 800 - 20 - 20)
  }

  func testOverflowWhenTheGroupReachesTheTopPadding() {
    let fits = RailLayout.resolve(height: 400, safeTop: 24, safeBottom: 0, itemCount: 4, itemHeight: item, hasMenu: true)
    XCTAssertFalse(fits.overflows)
    let crowded = RailLayout.resolve(height: 400, safeTop: 24, safeBottom: 0, itemCount: 5, itemHeight: item, hasMenu: true)
    XCTAssertTrue(crowded.overflows)
  }

  func testTopPaddingIsTwentyBelowTheTopInset() {
    // 400 - 20 (menu gap) - 44 (menu) - 40 (group gap) = 296 for the group.
    // Four items take 4 * 56 + 3 * 4 = 236, so the first starts at 60, which
    // is exactly the 40 pt top inset plus 20 pt of padding.
    let layout = RailLayout.resolve(height: 400, safeTop: 40, safeBottom: 0, itemCount: 4, itemHeight: item, hasMenu: true)
    XCTAssertEqual(layout.itemOffsets.first, 60)
    XCTAssertFalse(layout.overflows)
    let lower = RailLayout.resolve(height: 400, safeTop: 41, safeBottom: 0, itemCount: 4, itemHeight: item, hasMenu: true)
    XCTAssertTrue(lower.overflows)
  }

  func testSpacingComesFromTheProps() throws {
    let spacing = RailSpacing(top: 8, menuBottom: 12, primaryGroupGap: 24)
    let layout = RailLayout.resolve(height: 600, safeTop: 0, safeBottom: 10, itemCount: 2, itemHeight: item, hasMenu: true, spacing: spacing)
    let menuTop = try XCTUnwrap(layout.menuOffset)
    XCTAssertEqual(menuTop + RailMetrics.menuSize, 600 - 10 - 12)
    XCTAssertEqual(menuTop - (try XCTUnwrap(layout.itemOffsets.last) + item), 24)
  }

  func testSpecMatchesTheNavigationSpec() {
    XCTAssertEqual(RailSpacing.spec, RailSpacing(top: 20, menuBottom: 20, primaryGroupGap: 40))
  }

  func testItemsStepAboveAHorizontalFold() {
    let fold = RailBand(minY: 560, maxY: 600)
    let layout = RailLayout.resolve(height: 800, safeTop: 0, safeBottom: 0, itemCount: 5, itemHeight: item, hasMenu: true, bands: [fold])
    for top in layout.itemOffsets {
      XCTAssertFalse(fold.overlaps(minY: top, maxY: top + item), "item at \(top) straddles the fold")
    }
    let menuTop = layout.menuOffset ?? 0
    XCTAssertFalse(fold.overlaps(minY: menuTop, maxY: menuTop + RailMetrics.menuSize))
  }

  func testMenuStepsAboveACameraBand() throws {
    let camera = RailBand(minY: 720, maxY: 760)
    let layout = RailLayout.resolve(height: 800, safeTop: 0, safeBottom: 0, itemCount: 2, itemHeight: item, hasMenu: true, bands: [camera])
    let menuTop = try XCTUnwrap(layout.menuOffset)
    XCTAssertEqual(menuTop + RailMetrics.menuSize, 720)
    XCTAssertEqual(menuTop - (try XCTUnwrap(layout.itemOffsets.last) + item), 40)
  }

  func testStackedBandsAreAllCleared() {
    let bands = [RailBand(minY: 600, maxY: 640), RailBand(minY: 650, maxY: 700)]
    let layout = RailLayout.resolve(height: 800, safeTop: 0, safeBottom: 0, itemCount: 5, itemHeight: item, hasMenu: true, bands: bands)
    for top in layout.itemOffsets {
      for band in bands {
        XCTAssertFalse(band.overlaps(minY: top, maxY: top + item))
      }
    }
  }

  func testOverflowScrollsInTheTallestSpanClearOfABand() throws {
    // 400 - 20 - 44 = 336 menu top; the group ends 40 above it at 296. Five
    // 56 pt items do not fit, so they scroll. The band at 200-220 splits the
    // 20...296 range into 20...200 and 220...296; the taller one wins.
    let band = RailBand(minY: 200, maxY: 220)
    let layout = RailLayout.resolve(height: 400, safeTop: 0, safeBottom: 0, itemCount: 5, itemHeight: item, hasMenu: true, bands: [band])
    let span = try XCTUnwrap(layout.scrollSpan)
    XCTAssertEqual(span, RailSpan(minY: 20, maxY: 200))
    XCTAssertFalse(band.overlaps(minY: span.minY, maxY: span.maxY))
  }

  func testOverflowWithoutBandsScrollsFromTheTopPaddingToTheGroupGap() throws {
    let layout = RailLayout.resolve(height: 400, safeTop: 24, safeBottom: 0, itemCount: 5, itemHeight: item, hasMenu: true)
    XCTAssertEqual(try XCTUnwrap(layout.scrollSpan), RailSpan(minY: 44, maxY: 296))
  }

  func testFittingGroupHasNoScrollSpan() {
    let layout = RailLayout.resolve(height: 800, safeTop: 0, safeBottom: 0, itemCount: 3, itemHeight: item, hasMenu: true)
    XCTAssertNil(layout.scrollSpan)
  }

  func testTallestFreeSplitsOnAZeroHeightFold() {
    let fold = RailBand(minY: 150, maxY: 150)
    XCTAssertEqual(RailSpan.tallestFree(minY: 0, maxY: 200, avoiding: [fold]), RailSpan(minY: 0, maxY: 150))
  }

  func testTallestFreePrefersTheLowerSpanOnATie() {
    let band = RailBand(minY: 90, maxY: 110)
    XCTAssertEqual(RailSpan.tallestFree(minY: 0, maxY: 200, avoiding: [band]), RailSpan(minY: 110, maxY: 200))
  }

  func testTallestFreeFallsBackToTheRangeWhenBandsCoverIt() {
    let band = RailBand(minY: 0, maxY: 300)
    XCTAssertEqual(RailSpan.tallestFree(minY: 20, maxY: 200, avoiding: [band]), RailSpan(minY: 20, maxY: 200))
  }
}
