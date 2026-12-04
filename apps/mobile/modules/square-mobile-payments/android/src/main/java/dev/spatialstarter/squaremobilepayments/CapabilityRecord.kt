package dev.spatialstarter.squaremobilepayments

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** What the device side can do right now. `reason` fields are stable codes; the JS facade turns them into copy. */
class CapabilityRecord : Record {
  @Field var sdkInitialized: Boolean = false
  @Field var sdkVersion: String? = null
  @Field var environment: String? = null
  @Field var authorized: Boolean = false
  @Field var readerStatus: String = "unsupported"
  @Field var readerReason: String? = null
  @Field var tapToPayStatus: String = "unsupported"
  @Field var tapToPayReason: String? = null
}
