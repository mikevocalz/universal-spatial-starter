import XCTest
@testable import NativeNavigationLayout

final class RailGeometryTests: XCTestCase {
  func testTrailingInsetPadsAnOrdinaryRail() {
    let column = RailColumn.resolve(width: 80 + 47, safeTrailing: 47, hardwareWidth: 0)
    XCTAssertEqual(column, RailColumn(trailingPadding: 47, contentWidth: 80))
  }

  func testHardwareColumnIsConsumedOnce() {
    // iPhone Duo: the shell already sized the rail to the 72 pt system column.
    let column = RailColumn.resolve(width: 72, safeTrailing: 72, hardwareWidth: 72)
    XCTAssertEqual(column, RailColumn(trailingPadding: 0, contentWidth: 72))
  }

  func testNegativeInsetIsIgnored() {
    XCTAssertEqual(RailColumn.resolve(width: 80, safeTrailing: -3, hardwareWidth: 0).trailingPadding, 0)
  }

  func testHorizontalFoldAcrossTheRailIsABand() {
    let band = RailBand(x: -400, y: 380, width: 900, height: 24, railWidth: 80, railHeight: 800)
    XCTAssertEqual(band, RailBand(minY: 380, maxY: 404))
  }

  func testRegionBesideTheRailIsIgnored() {
    XCTAssertNil(RailBand(x: -300, y: 0, width: 40, height: 40, railWidth: 80, railHeight: 800))
  }

  func testVerticalFoldDownTheRailIsNotABand() {
    XCTAssertNil(RailBand(x: 30, y: 0, width: 0, height: 800, railWidth: 80, railHeight: 800))
  }

  func testCameraAtTheTopIsClippedToTheRail() {
    let band = RailBand(x: 10, y: -12, width: 40, height: 52, railWidth: 80, railHeight: 800)
    XCTAssertEqual(band, RailBand(minY: 0, maxY: 40))
  }

  func testZeroSizeRegionIsIgnored() {
    XCTAssertNil(RailBand(x: 10, y: 10, width: 0, height: 0, railWidth: 80, railHeight: 800))
  }

  func testFlatFoldReportedAtZeroHeightStillCrossesTheRail() {
    // A separating fold with no width is still a boundary (foldable-layouts §4).
    XCTAssertEqual(RailBand(x: -500, y: 400, width: 1000, height: 0, railWidth: 80, railHeight: 800), RailBand(minY: 400, maxY: 400))
  }

  func testDrawerPanelWidth() {
    XCTAssertEqual(DrawerMetrics.panelWidth(containerWidth: 1000), 360)
    XCTAssertEqual(DrawerMetrics.panelWidth(containerWidth: 360), 306)
    XCTAssertEqual(DrawerMetrics.panelWidth(containerWidth: 300), 280)
    XCTAssertEqual(DrawerMetrics.panelWidth(containerWidth: 250), 250)
  }

  func testDrawerFollowsLeftwardDragOnly() {
    XCTAssertEqual(DrawerMetrics.offset(translation: -50), -50)
    XCTAssertEqual(DrawerMetrics.offset(translation: 50), 0)
  }

  func testDrawerSwipeDismissal() {
    XCTAssertFalse(DrawerMetrics.shouldDismiss(translation: -100, predictedEnd: -120, panelWidth: 360))
    XCTAssertTrue(DrawerMetrics.shouldDismiss(translation: -121, predictedEnd: -121, panelWidth: 360))
    XCTAssertTrue(DrawerMetrics.shouldDismiss(translation: -40, predictedEnd: -200, panelWidth: 360))
    XCTAssertFalse(DrawerMetrics.shouldDismiss(translation: 80, predictedEnd: 200, panelWidth: 360))
  }
}
