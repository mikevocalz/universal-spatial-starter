// A drawer group as the drawer wrapper sends it (`NativeDrawerSectionRecord`
// in packages/app/navigation/native-nav-records.ts).
// SOT-KEYWORDS: drawer section record expo field
import ExpoModulesCore

struct DrawerSectionRecord: Record {
  @Field var id: String = ""
  @Field var label: String = ""
  @Field var items: [NavItemRecord] = []
}
