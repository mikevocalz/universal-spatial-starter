// A destination as the JS wrappers send it (`NativeNavItemRecord` in
// packages/app/navigation/native-nav-records.ts).
// SOT-KEYWORDS: native nav item record expo field
import ExpoModulesCore

struct NavItemRecord: Record {
  @Field var id: String = ""
  @Field var label: String = ""
  @Field var shortLabel: String?
  @Field var systemImage: String = ""
}
