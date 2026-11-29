import XCTest
@testable import NativeNavigationLayout

final class NavItemModelTests: XCTestCase {
  private let inbox = NavItemInput(id: "inbox", label: "Inbox", systemImage: "message")
  private let shop = NavItemInput(id: "shop", label: "Shop", systemImage: "bag")

  func testSelectionFollowsSelectedId() {
    let models = NavItemModel.models(inputs: [shop, inbox], selectedId: "inbox", badges: [:], badgeNoun: "new")
    XCTAssertEqual(models.map(\.isSelected), [false, true])
  }

  func testNoSelectionWhenSelectedIdIsNil() {
    let models = NavItemModel.models(inputs: [shop, inbox], selectedId: nil, badges: [:], badgeNoun: "new")
    XCTAssertEqual(models.map(\.isSelected), [false, false])
  }

  func testBadgeTextAndVoiceOverValue() {
    let model = NavItemModel(input: inbox, selectedId: nil, badgeCount: 3, badgeNoun: "new")
    XCTAssertEqual(model.badgeText, "3")
    XCTAssertEqual(model.accessibilityValue, "3 new")
  }

  func testBadgeCapsAtNinetyNinePlusButVoiceOverReadsTheCount() {
    let model = NavItemModel(input: inbox, selectedId: nil, badgeCount: 140, badgeNoun: "new")
    XCTAssertEqual(model.badgeText, "99+")
    XCTAssertEqual(model.accessibilityValue, "140 new")
  }

  func testZeroAndNegativeCountsShowNoBadge() {
    for count in [0, -2] {
      let model = NavItemModel(input: inbox, selectedId: nil, badgeCount: count, badgeNoun: "new")
      XCTAssertNil(model.badgeText)
      XCTAssertNil(model.accessibilityValue)
    }
  }

  func testEmptyNounReadsTheBareCount() {
    XCTAssertEqual(NavItemModel(input: inbox, selectedId: nil, badgeCount: 2, badgeNoun: "").accessibilityValue, "2")
  }

  func testBadgesAreMatchedById() {
    let models = NavItemModel.models(inputs: [shop, inbox], selectedId: nil, badges: ["inbox": 4, "orders": 1], badgeNoun: "new")
    XCTAssertEqual(models.map(\.badgeText), [nil, "4"])
  }

  func testDuplicateIdsKeepTheFirst() {
    let copy = NavItemInput(id: "shop", label: "Shop again", systemImage: "bag.fill")
    let models = NavItemModel.models(inputs: [shop, copy, inbox], selectedId: nil, badges: [:], badgeNoun: "new")
    XCTAssertEqual(models.map(\.label), ["Shop", "Inbox"])
  }

  func testLabelAndSymbolPassThrough() {
    let model = NavItemModel(input: shop, selectedId: "shop", badgeCount: nil, badgeNoun: "new")
    XCTAssertEqual(model.id, "shop")
    XCTAssertEqual(model.label, "Shop")
    XCTAssertEqual(model.systemImage, "bag")
  }

  func testShortLabelFallsBackToTheFullLabel() {
    let returns = NavItemInput(id: "returns", label: "Returns and exchanges", shortLabel: "Returns", systemImage: "arrow.uturn.backward")
    XCTAssertEqual(NavItemModel(input: returns, selectedId: nil, badgeCount: nil, badgeNoun: "").shortLabel, "Returns")
    XCTAssertEqual(NavItemModel(input: returns, selectedId: nil, badgeCount: nil, badgeNoun: "").label, "Returns and exchanges")
    XCTAssertEqual(NavItemModel(input: shop, selectedId: nil, badgeCount: nil, badgeNoun: "").shortLabel, "Shop")
    let blank = NavItemInput(id: "care", label: "Customer care", shortLabel: "", systemImage: "lifepreserver")
    XCTAssertEqual(blank.shortLabel, "Customer care")
  }

  func testDrawerSectionsDropEmptyGroupsAndKeepOrder() {
    let sections = DrawerSectionModel.models(
      sections: [
        DrawerSectionInput(id: "shopping", label: "Shopping services", items: [NavItemInput(id: "wishlist", label: "Wishlist", systemImage: "heart")]),
        DrawerSectionInput(id: "design", label: "Design services", items: []),
        DrawerSectionInput(id: "labs", label: "Starter labs", items: [NavItemInput(id: "labs-native", label: "Native", systemImage: "cube")]),
      ],
      selectedId: "labs-native",
      badges: [:],
      badgeNoun: "new"
    )
    XCTAssertEqual(sections.map(\.id), ["shopping", "labs"])
    XCTAssertEqual(sections[1].items.first?.isSelected, true)
  }
}
