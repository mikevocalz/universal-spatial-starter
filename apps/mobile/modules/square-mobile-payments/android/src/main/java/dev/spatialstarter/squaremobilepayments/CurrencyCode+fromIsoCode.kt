package dev.spatialstarter.squaremobilepayments

import com.squareup.sdk.mobilepayments.payment.CurrencyCode

/** The SDK currency for an ISO 4217 code, or null when the SDK has none for it. */
internal fun currencyCodeOf(isoCode: String): CurrencyCode? =
  CurrencyCode.entries.firstOrNull { it.name == isoCode.uppercase() }
