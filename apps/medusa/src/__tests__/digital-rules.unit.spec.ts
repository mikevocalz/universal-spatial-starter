import { digitalFileOf, digitalKindOf, grantUnits } from "../modules/digital/rules"

describe("digital variants", () => {
  it("are a download or a gift card only by their metadata", () => {
    expect(digitalKindOf({ digital: "download" })).toBe("download")
    expect(digitalKindOf({ digital: "gift_card" })).toBe("gift_card")
    expect(digitalKindOf({ digital: "subscription" })).toBeNull()
    expect(digitalKindOf({ digital: true })).toBeNull()
    expect(digitalKindOf(null)).toBeNull()
    expect(digitalKindOf(undefined)).toBeNull()
  })

  it("read the download's file id, ignoring blanks and non-strings", () => {
    expect(digitalFileOf({ digital_file_id: " file_01 " })).toBe("file_01")
    expect(digitalFileOf({ digital_file_id: "  " })).toBeNull()
    expect(digitalFileOf({ digital_file_id: 7 })).toBeNull()
    expect(digitalFileOf({})).toBeNull()
  })

  it("grant one gift card per unit and one download per line", () => {
    expect(grantUnits("gift_card", 3)).toEqual([0, 1, 2])
    expect(grantUnits("gift_card", 0)).toEqual([])
    expect(grantUnits("download", 4)).toEqual([0])
    expect(grantUnits("download", 0)).toEqual([])
  })
})
