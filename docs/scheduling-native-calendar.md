# Calendar and scheduling migration
Use Moyo's existing resource-major grid and lane/snap policy, not another calendar library. The starter's own @acme/ui workspace (packages/ui) owns the date/time controls and scheduling UI. Moyo Learn #165 modernizes its existing scheduler independently and is the implementation reference, not a runtime or release dependency. Native date/time adapters use Expo UI's SwiftUI/Compose implementation on mobile and native browser inputs on web. Do not add NYC-Tron UI or another calendar library.
## Included here
- Medusa Admin > Delivery calendar reads confirmed delivery bookings and unexpired holds from the delivery-slot module. Each zone is a resource and its local time is labeled. No customer contact data is returned.
- Payload Admin > Inbox > Consultation slots displays a calendar before the collection list, using the existing access-controlled REST API and the same AdminSchedule component. Local viewer zone is shown; cancelled slots are excluded.
- Existing advisor consultations screen uses calendar and time controls. Explicit visible initial values: tomorrow at 09:00 local time; no submission until the user presses Offer.
- Pure civil-date and lane tests. No new Redis or third-party calendar dependency.
## Read-only scheduling boundary
The admin grid is intentionally read-only: enabling drag without an atomic Medusa capacity-aware reschedule workflow and Payload advisor-availability transaction would be unsafe. A future scheduling-write phase must adapt Moyo's full grid/reschedule contract into the starter's existing packages/ui/scheduling, preserving its own theme tokens, platform entry points and Storybook conventions, implement server-side moves with authorization and optimistic concurrency, source/destination locks, capacity/conflict tests, audit events and durable Twilio/Resend/Expo notifications. Month/week/resource views, resource reassignment, resizing, accessible keyboard moves and DST-safe timezone policy (including ambiguous local times) also remain outside this read-only foundation.
Expo references: https://docs.expo.dev/versions/latest/sdk/ui/drop-in-replacements/datetimepicker/ ; follow skills/expo/expo-ui/SKILL.md, expo-native-ui, expo-router and expo-animation.

### Semantic UI remediation
The shared semantic admin host foundation from PR #99 is now on main. CalendarDatePicker and AdminSchedule render through that existing UI package boundary; CSS owns static styling and only booking geometry remains dynamic. The raw JSX lint and AST regression guard covers both components. Scheduling conflict handling and drag-to-reschedule remain outside this read-only foundation.

### Consolidated calendar contract
PR #93's civil-date tests and month-grid UI are retained as CalendarMonthGrid. CalendarDatePicker and CalendarTimePicker keep the platform-native implementation on iOS/Android and semantic host inputs on web. Canonical minimumDate/maximumDate and legacy min/max share one normalization function. No second picker package. Scheduling writes, timezone disambiguation, and broader device verification remain separate gates.
